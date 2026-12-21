import {
  BadRequestException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GeminiIntelligenceService } from '../../common/ai/gemini-intelligence.service';
import { safeFetch, validateExternalUrl } from '../../common/security/ssrf.util';
import { CompetitorAdEntity } from '../../database/entities/brand-commerce.entities';
import type { AnalyzeCompetitorAdDto } from './dto/competitor-analyzer.dto';

export const MAX_COMPETITOR_MEDIA_BYTES = 12 * 1024 * 1024;

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

function resolveMediaTypeAndMime(rawContentType: string | null, url: string): {
  mediaType: 'image' | 'video';
  mimeType: string;
} {
  const normalized = (rawContentType || '').split(';')[0].trim().toLowerCase();
  if (ALLOWED_IMAGE_MIMES.has(normalized)) {
    return { mediaType: 'image', mimeType: normalized };
  }
  if (ALLOWED_VIDEO_MIMES.has(normalized)) {
    return { mediaType: 'video', mimeType: normalized };
  }

  // Infer from URL extension only if server returned generic octet-stream
  if (!normalized || normalized === 'application/octet-stream') {
    const pathname = new URL(url).pathname.toLowerCase();
    if (pathname.endsWith('.mp4')) return { mediaType: 'video', mimeType: 'video/mp4' };
    if (pathname.endsWith('.webm')) return { mediaType: 'video', mimeType: 'video/webm' };
    if (pathname.endsWith('.mov')) return { mediaType: 'video', mimeType: 'video/quicktime' };
    if (pathname.endsWith('.png')) return { mediaType: 'image', mimeType: 'image/png' };
    if (pathname.endsWith('.webp')) return { mediaType: 'image', mimeType: 'image/webp' };
    if (pathname.endsWith('.jpg') || pathname.endsWith('.jpeg')) {
      return { mediaType: 'image', mimeType: 'image/jpeg' };
    }
  }

  throw new BadRequestException(
    `Unsupported competitor media type "${normalized || 'unknown'}". Allowed: image/jpeg, image/png, image/webp, video/mp4, video/webm, video/quicktime.`,
  );
}

@Injectable()
export class CompetitorAnalyzerService {
  constructor(
    @InjectRepository(CompetitorAdEntity)
    private readonly adRepo: Repository<CompetitorAdEntity>,
    private readonly geminiService: GeminiIntelligenceService,
  ) {}

  async analyzeCompetitorAd(
    organizationId: string,
    adId: string,
    userId: string,
    dto: AnalyzeCompetitorAdDto,
  ) {
    const ad = await this.adRepo.findOne({
      where: { id: adId, organizationId },
    });
    if (!ad) {
      throw new NotFoundException('Competitor ad not found in this workspace.');
    }

    const rawMediaUrl = dto.mediaUrl?.trim() || ad.videoUrl?.trim() || ad.thumbnailUrl?.trim();
    if (!rawMediaUrl) {
      throw new BadRequestException(
        'No image or video URL available for this competitor ad. Provide mediaUrl or attach videoUrl/thumbnailUrl.',
      );
    }

    const validatedUrl = (await validateExternalUrl(rawMediaUrl, { httpsOnly: true })).toString();

    const response = await safeFetch(validatedUrl, {
      method: 'GET',
      httpsOnly: true,
      timeoutMs: 15_000,
    });

    if (!response.ok) {
      throw new ServiceUnavailableException(
        `Failed to fetch competitor media (HTTP ${response.status}).`,
      );
    }

    const declaredLength = Number(response.headers.get('content-length') || 0);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_COMPETITOR_MEDIA_BYTES) {
      throw new PayloadTooLargeException(
        `Competitor media exceeds the maximum allowed size of ${Math.round(MAX_COMPETITOR_MEDIA_BYTES / (1024 * 1024))}MB.`,
      );
    }

    const { mediaType, mimeType } = resolveMediaTypeAndMime(
      response.headers.get('content-type'),
      validatedUrl,
    );

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength === 0) {
      throw new BadRequestException('Fetched competitor media file is empty.');
    }
    if (arrayBuffer.byteLength > MAX_COMPETITOR_MEDIA_BYTES) {
      throw new PayloadTooLargeException(
        `Competitor media exceeds the maximum allowed size of ${Math.round(MAX_COMPETITOR_MEDIA_BYTES / (1024 * 1024))}MB.`,
      );
    }

    const base64Data = Buffer.from(arrayBuffer).toString('base64');

    const analysis = await this.geminiService.analyzeCompetitorMedia({
      mediaType,
      mimeType,
      base64Data,
      platform: ad.platform,
      formatLabel: ad.formatLabel,
      title: ad.title,
      existingHook: ad.hook,
    });

    const shouldApply = dto.applyToAd !== false;
    let updatedAd = ad;

    if (shouldApply) {
      if (analysis.fullScript) {
        ad.fullScript = analysis.fullScript;
      }
      if (analysis.pitchAngle) {
        ad.pitchAngle = analysis.pitchAngle;
      }
      if (analysis.tone) {
        ad.tone = analysis.tone;
      }
      if (analysis.visualStyle) {
        ad.visualStyle = analysis.visualStyle;
      }
      if (analysis.pacing) {
        ad.pacing = analysis.pacing;
      }
      if (analysis.ctaLabel) {
        ad.ctaLabel = analysis.ctaLabel;
      }
      if (analysis.hookText && (!ad.hook?.trim() || dto.overwriteHook === true)) {
        ad.hook = analysis.hookText.slice(0, 2000);
      }
      if (dto.mediaUrl?.trim()) {
        if (mediaType === 'video') {
          ad.videoUrl = validatedUrl;
        } else if (!ad.thumbnailUrl?.trim()) {
          ad.thumbnailUrl = validatedUrl;
        }
      }
      ad.updatedBy = userId;
      updatedAd = await this.adRepo.save(ad);
    }

    return {
      competitorAd: updatedAd,
      mediaType,
      mimeType,
      mediaUrl: validatedUrl,
      appliedToAd: shouldApply,
      analysis,
    };
  }
}

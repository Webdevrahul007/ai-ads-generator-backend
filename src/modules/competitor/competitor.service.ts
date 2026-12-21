import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { safeFetch, validateExternalUrl } from '../../common/security/ssrf.util';
import {
  CompetitorAdEntity,
  type CompetitorPlatform,
  TrackedCompetitorEntity,
} from '../../database/entities/brand-commerce.entities';
import { MediaGenerationService } from '../media-generation/media-generation.service';
import type { VariantStyleBlueprint } from '../media-generation/studio-helpers.util';
import type {
  CreateCompetitorAdDto,
  CreateCompetitorDto,
  RemixCompetitorAdDto,
  UpdateCompetitorAdDto,
} from './dto/competitor.dto';

export interface CompetitorBriefOptions {
  strategy?: 'same_style' | 'counter';
  pitchAngle?: string;
  tone?: string;
  visualStyle?: string;
  pacing?: string;
  ctaLabel?: string;
  styleNotes?: string;
  customBrief?: string;
}

export interface CompetitorAdBriefResult {
  strategy: 'same_style' | 'counter';
  briefPrompt: string;
  styleBlueprint: VariantStyleBlueprint;
  counterAngles: Array<{ angle: string; headline: string; cta: string }>;
}

function inferPitchAngle(ad: CompetitorAdEntity): string {
  const haystack = `${ad.formatLabel} ${ad.hook} ${ad.fullScript ?? ''}`.toLowerCase();
  if (/before\s*\/?\s*after|transform|days? later/.test(haystack)) return 'Before-After Transformation';
  if (/review|testimonial|creator|ugc|switched|real customer/.test(haystack)) {
    return 'UGC Social Proof';
  }
  if (/vs\.?|compare|instead of|overpriced|better than/.test(haystack)) return 'Comparison / Us vs Them';
  if (/\d+\s*(reasons?|ways?|things?|secrets?)|listicle/.test(haystack)) return 'Listicle Hook';
  if (/unbox|demo|how to|tutorial|watch/.test(haystack)) return 'Product Demo';
  if (/\d+%|limited|sale|off today|bundle|free shipping/.test(haystack)) return 'Offer & Urgency';
  return 'Problem-Solution';
}

function inferHookPattern(hook: string): string {
  const trimmed = hook.trim().replace(/\s+/g, ' ');
  if (trimmed.endsWith('?')) return `Question hook (${trimmed.slice(0, 120)})`;
  if (/^(stop|wait|don't|never|quit)\b/i.test(trimmed)) {
    return `Pattern-interrupt callout (${trimmed.slice(0, 120)})`;
  }
  if (/^\d+\s/.test(trimmed)) return `Numbered curiosity hook (${trimmed.slice(0, 120)})`;
  if (/^(i|we|my)\b/i.test(trimmed)) return `First-person story hook (${trimmed.slice(0, 120)})`;
  return `Direct statement hook (${trimmed.slice(0, 120)})`;
}

function inferTone(ad: CompetitorAdEntity): string {
  const format = ad.formatLabel.toLowerCase();
  if (format.includes('ugc') || format.includes('creator')) return 'Authentic conversational UGC';
  if (format.includes('luxury') || format.includes('editorial')) return 'Polished editorial';
  if (format.includes('founder')) return 'Direct founder-led';
  if (ad.platform === 'TikTok') return 'Fast native social';
  return 'Clear direct-response';
}

function inferVisualStyle(ad: CompetitorAdEntity): string {
  const format = ad.formatLabel.toLowerCase();
  if (format.includes('ugc')) {
    return `Handheld creator framing (${ad.aspectRatio}), natural daylight, bold readable captions`;
  }
  if (format.includes('static') || format.includes('carousel')) {
    return `Clean high-contrast layout (${ad.aspectRatio}), strong hero subject, crisp offer badge`;
  }
  return `Dynamic ${ad.platform} ${ad.formatLabel} framing (${ad.aspectRatio}), punchy opening visual, legible overlays`;
}

function inferPacing(ad: CompetitorAdEntity): string {
  if (ad.platform === 'TikTok') return 'Fast 1.5s cuts with immediate first-frame hook';
  if (ad.platform === 'YouTube') return 'Strong 5s hook followed by structured demo beats';
  return 'Scroll-stopping opening beat, tight proof middle, clear closing CTA';
}

function inferScriptCadence(ad: CompetitorAdEntity): string | null {
  const script = ad.fullScript?.trim();
  if (!script) return null;
  const wordCount = script.split(/\s+/).filter(Boolean).length;
  const sentenceCount = script.split(/[.!?]+/).filter((s) => s.trim().length > 0).length || 1;
  const avgWordsPerSentence = Math.round(wordCount / sentenceCount);
  return `${wordCount} words across ${sentenceCount} beats (~${avgWordsPerSentence} words/beat)`;
}

export function buildCompetitorAdBrief(
  ad: CompetitorAdEntity,
  options: CompetitorBriefOptions = {},
): CompetitorAdBriefResult {
  const strategy = options.strategy ?? 'same_style';
  const pitchAngle = options.pitchAngle?.trim() || ad.pitchAngle?.trim() || inferPitchAngle(ad);
  const tone = options.tone?.trim() || ad.tone?.trim() || inferTone(ad);
  const visualStyle =
    options.visualStyle?.trim() || ad.visualStyle?.trim() || inferVisualStyle(ad);
  const pacing = options.pacing?.trim() || ad.pacing?.trim() || inferPacing(ad);
  const ctaLabel = options.ctaLabel?.trim() || ad.ctaLabel?.trim() || 'Shop Now';
  const hookPattern = inferHookPattern(ad.hook);
  const scriptCadence = inferScriptCadence(ad);
  const styleBlueprint: VariantStyleBlueprint = {
    strategy,
    pitchAngle,
    tone,
    visualStyle,
    pacing,
    ctaLabel,
    hookPattern,
    scriptCadence,
  };

  if (strategy === 'counter') {
    const hookExcerpt = ad.hook.trim().slice(0, 180);
    const briefParts = [
      options.customBrief?.trim()
        ? options.customBrief.trim()
        : `Counter-position "${ad.competitorName}" (${ad.platform} ${ad.formatLabel}) ad "${ad.title}".`,
      `Competitor hook observed: "${hookExcerpt}".`,
      `Deliver a sharper opening visual hook, stronger social proof, and clearer offer differentiation.`,
      ...(options.styleNotes?.trim() ? [`Style notes: ${options.styleNotes.trim()}.`] : []),
    ];

    return {
      strategy: 'counter',
      briefPrompt: briefParts.join(' ').slice(0, 2000),
      styleBlueprint,
      counterAngles: [
        {
          angle: 'Contrarian Proof',
          headline: `Why ${ad.formatLabel} buyers switch within 7 days`,
          cta: 'See Comparison',
        },
        {
          angle: 'Direct Pain Buster',
          headline: `Skip the guesswork — proven results without compromise`,
          cta: 'Try Risk-Free',
        },
        {
          angle: 'UGC Testimonial Lead',
          headline: `Real customer breakdown vs "${ad.competitorName}"`,
          cta: 'Watch Review',
        },
        {
          angle: 'Offer Urgency',
          headline: `Upgrade your routine with today's bundle offer`,
          cta: ctaLabel || 'Claim Offer',
        },
      ],
    };
  }

  // same_style mode: mirror pitch structure, cadence, tone, visual style, and pacing for OUR product
  const briefParts = [
    options.customBrief?.trim()
      ? options.customBrief.trim()
      : `Create an original ad in the same ${ad.platform} ${ad.formatLabel} pitch style.`,
    `Match pitch angle: ${pitchAngle}.`,
    `Hook cadence: ${hookPattern}.`,
    ...(scriptCadence ? [`Script cadence: ${scriptCadence}.`] : []),
    `Tone: ${tone}. Visual style: ${visualStyle}. Pacing: ${pacing}.`,
    `Adapt 100% of copy and claims to our own product and brand — do not mention competitor brand names.`,
    ...(options.styleNotes?.trim() ? [`Extra style notes: ${options.styleNotes.trim()}.`] : []),
  ];

  return {
    strategy: 'same_style',
    briefPrompt: briefParts.join(' ').slice(0, 2000),
    styleBlueprint,
    counterAngles: [
      {
        angle: 'Hook Mirror',
        headline: `Same ${pitchAngle} opening rhythm adapted for our product`,
        cta: ctaLabel,
      },
      {
        angle: 'Pitch & Tone Match',
        headline: `Deliver the core benefit in a ${tone} voice`,
        cta: ctaLabel,
      },
      {
        angle: 'Visual Pacing Match',
        headline: `Follow "${pacing}" visual beats with our product hero`,
        cta: ctaLabel,
      },
      {
        angle: 'Offer & CTA Mirror',
        headline: `Close with a direct "${ctaLabel}" offer frame`,
        cta: ctaLabel,
      },
    ],
  };
}

export function buildCompetitorCounterBrief(ad: CompetitorAdEntity): {
  briefPrompt: string;
  counterAngles: Array<{ angle: string; headline: string; cta: string }>;
} {
  const result = buildCompetitorAdBrief(ad, { strategy: 'counter' });
  return {
    briefPrompt: result.briefPrompt,
    counterAngles: result.counterAngles,
  };
}

@Injectable()
export class CompetitorService {
  constructor(
    @InjectRepository(TrackedCompetitorEntity)
    private readonly competitorRepo: Repository<TrackedCompetitorEntity>,
    @InjectRepository(CompetitorAdEntity)
    private readonly adRepo: Repository<CompetitorAdEntity>,
    private readonly mediaGenerationService: MediaGenerationService,
  ) {}

  async listCompetitors(organizationId: string): Promise<TrackedCompetitorEntity[]> {
    return this.competitorRepo.find({
      where: { organizationId },
      order: { createdAt: 'DESC' },
    });
  }

  async addCompetitor(
    organizationId: string,
    userId: string,
    dto: CreateCompetitorDto,
  ): Promise<TrackedCompetitorEntity> {
    let normalizedDomain: string | null = null;
    let resolvedThumbnail = dto.thumbnailUrl?.trim() || null;

    if (resolvedThumbnail) {
      const safeThumb = await validateExternalUrl(resolvedThumbnail, { httpsOnly: true });
      resolvedThumbnail = safeThumb.toString();
    }

    if (dto.domain?.trim()) {
      const candidate = /^https?:\/\//i.test(dto.domain.trim())
        ? dto.domain.trim()
        : `https://${dto.domain.trim()}`;
      const safeDomainUrl = await validateExternalUrl(candidate, { httpsOnly: true });
      normalizedDomain = safeDomainUrl.hostname;

      if (dto.fetchMetadata) {
        const meta = await this.probeWebsiteMetadata(safeDomainUrl.toString());
        if (!resolvedThumbnail && meta.ogImage) {
          resolvedThumbnail = meta.ogImage;
        }
      }
    }

    const entity = this.competitorRepo.create({
      organizationId,
      name: dto.name.trim(),
      domain: normalizedDomain,
      activeAds: 0,
      avgDays: 0,
      primaryTag: dto.primaryTag ?? 'UGC',
      badgeTone: dto.badgeTone ?? 'yellow',
      thumbnailUrl: resolvedThumbnail,
      lastSyncedAt: new Date(),
      createdBy: userId,
      updatedBy: userId,
    });

    return this.competitorRepo.save(entity);
  }

  async syncCompetitor(
    organizationId: string,
    competitorId: string,
    userId: string,
  ): Promise<TrackedCompetitorEntity> {
    const competitor = await this.competitorRepo.findOne({
      where: { id: competitorId, organizationId },
    });
    if (!competitor) {
      throw new NotFoundException('Tracked competitor not found.');
    }

    const ads = await this.adRepo.find({
      where: { organizationId, competitorId: competitor.id },
    });

    competitor.activeAds = ads.length;
    competitor.avgDays = ads.length
      ? Math.round(ads.reduce((sum, item) => sum + item.daysActive, 0) / ads.length)
      : 0;
    competitor.lastSyncedAt = new Date();
    competitor.updatedBy = userId;

    return this.competitorRepo.save(competitor);
  }

  async deleteCompetitor(organizationId: string, competitorId: string): Promise<{ success: true }> {
    const competitor = await this.competitorRepo.findOne({
      where: { id: competitorId, organizationId },
    });
    if (!competitor) {
      throw new NotFoundException('Tracked competitor not found.');
    }
    await this.competitorRepo.softRemove(competitor);
    return { success: true };
  }

  async listCompetitorAds(
    organizationId: string,
    filters?: {
      competitorId?: string;
      platform?: CompetitorPlatform;
      savedOnly?: boolean;
    },
  ): Promise<CompetitorAdEntity[]> {
    const qb = this.adRepo
      .createQueryBuilder('ad')
      .where('ad.organization_id = :orgId', { orgId: organizationId })
      .andWhere('ad.deleted_at IS NULL');

    if (filters?.competitorId) {
      qb.andWhere('ad.competitor_id = :competitorId', { competitorId: filters.competitorId });
    }
    if (filters?.platform) {
      qb.andWhere('ad.platform = :platform', { platform: filters.platform });
    }
    if (filters?.savedOnly) {
      qb.andWhere('ad.is_saved = :saved', { saved: true });
    }

    return qb.orderBy('ad.days_active', 'DESC').addOrderBy('ad.created_at', 'DESC').take(100).getMany();
  }

  async createCompetitorAd(
    organizationId: string,
    userId: string,
    dto: CreateCompetitorAdDto,
  ): Promise<CompetitorAdEntity> {
    let linkedCompetitor: TrackedCompetitorEntity | null = null;
    if (dto.competitorId) {
      linkedCompetitor = await this.competitorRepo.findOne({
        where: { id: dto.competitorId, organizationId },
      });
      if (!linkedCompetitor) {
        throw new NotFoundException('Linked competitor not found in this workspace.');
      }
    }

    const safeThumb = dto.thumbnailUrl?.trim()
      ? (await validateExternalUrl(dto.thumbnailUrl.trim(), { httpsOnly: true })).toString()
      : null;
    const safeAdUrl = dto.adUrl?.trim()
      ? (await validateExternalUrl(dto.adUrl.trim(), { httpsOnly: true })).toString()
      : null;
    const safeVideoUrl = dto.videoUrl?.trim()
      ? (await validateExternalUrl(dto.videoUrl.trim(), { httpsOnly: true })).toString()
      : null;

    const saved = await this.adRepo.save(
      this.adRepo.create({
        organizationId,
        competitorId: linkedCompetitor?.id ?? null,
        competitorName: dto.competitorName.trim(),
        platform: dto.platform,
        formatLabel: dto.formatLabel.trim(),
        title: dto.title.trim(),
        daysActive: dto.daysActive ?? 1,
        hook: dto.hook.trim(),
        fullScript: dto.fullScript?.trim() || null,
        ctaLabel: dto.ctaLabel?.trim() || null,
        pitchAngle: dto.pitchAngle?.trim() || null,
        tone: dto.tone?.trim() || null,
        visualStyle: dto.visualStyle?.trim() || null,
        pacing: dto.pacing?.trim() || null,
        adUrl: safeAdUrl,
        videoUrl: safeVideoUrl,
        thumbnailUrl: safeThumb,
        aspectRatio: dto.aspectRatio ?? '9:16',
        externalAdId: dto.externalAdId?.trim() ?? null,
        isSaved: false,
        createdBy: userId,
        updatedBy: userId,
      }),
    );

    if (linkedCompetitor) {
      await this.syncCompetitor(organizationId, linkedCompetitor.id, userId).catch(() => undefined);
    }

    return saved;
  }

  async updateCompetitorAd(
    organizationId: string,
    adId: string,
    userId: string,
    dto: UpdateCompetitorAdDto,
  ): Promise<CompetitorAdEntity> {
    const ad = await this.adRepo.findOne({ where: { id: adId, organizationId } });
    if (!ad) {
      throw new NotFoundException('Competitor ad not found.');
    }

    if (dto.formatLabel !== undefined) ad.formatLabel = dto.formatLabel.trim();
    if (dto.title !== undefined) ad.title = dto.title.trim();
    if (dto.daysActive !== undefined) ad.daysActive = dto.daysActive;
    if (dto.hook !== undefined) ad.hook = dto.hook.trim();
    if (dto.fullScript !== undefined) ad.fullScript = dto.fullScript.trim() || null;
    if (dto.ctaLabel !== undefined) ad.ctaLabel = dto.ctaLabel.trim() || null;
    if (dto.pitchAngle !== undefined) ad.pitchAngle = dto.pitchAngle.trim() || null;
    if (dto.tone !== undefined) ad.tone = dto.tone.trim() || null;
    if (dto.visualStyle !== undefined) ad.visualStyle = dto.visualStyle.trim() || null;
    if (dto.pacing !== undefined) ad.pacing = dto.pacing.trim() || null;
    if (dto.aspectRatio !== undefined) ad.aspectRatio = dto.aspectRatio;

    if (dto.thumbnailUrl !== undefined) {
      ad.thumbnailUrl = dto.thumbnailUrl.trim()
        ? (await validateExternalUrl(dto.thumbnailUrl.trim(), { httpsOnly: true })).toString()
        : null;
    }
    if (dto.adUrl !== undefined) {
      ad.adUrl = dto.adUrl.trim()
        ? (await validateExternalUrl(dto.adUrl.trim(), { httpsOnly: true })).toString()
        : null;
    }
    if (dto.videoUrl !== undefined) {
      ad.videoUrl = dto.videoUrl.trim()
        ? (await validateExternalUrl(dto.videoUrl.trim(), { httpsOnly: true })).toString()
        : null;
    }

    ad.updatedBy = userId;
    return this.adRepo.save(ad);
  }

  async toggleSavedAd(
    organizationId: string,
    adId: string,
    userId: string,
    isSaved: boolean,
  ): Promise<CompetitorAdEntity> {
    const ad = await this.adRepo.findOne({ where: { id: adId, organizationId } });
    if (!ad) {
      throw new NotFoundException('Competitor ad not found.');
    }
    ad.isSaved = isSaved;
    ad.updatedBy = userId;
    return this.adRepo.save(ad);
  }

  async deleteCompetitorAd(organizationId: string, adId: string): Promise<{ success: true }> {
    const ad = await this.adRepo.findOne({ where: { id: adId, organizationId } });
    if (!ad) {
      throw new NotFoundException('Competitor ad not found.');
    }
    await this.adRepo.softRemove(ad);
    return { success: true };
  }

  async remixCompetitorAd(
    organizationId: string,
    adId: string,
    userId: string,
    dto: RemixCompetitorAdDto,
    correlationId?: string,
  ) {
    const ad = await this.adRepo.findOne({ where: { id: adId, organizationId } });
    if (!ad) {
      throw new NotFoundException('Competitor ad not found.');
    }

    const brief = buildCompetitorAdBrief(ad, {
      strategy: dto.strategy ?? 'same_style',
      pitchAngle: dto.pitchAngle,
      tone: dto.tone,
      visualStyle: dto.visualStyle,
      pacing: dto.pacing,
      ctaLabel: dto.ctaLabel,
      styleNotes: dto.styleNotes,
      customBrief: dto.customBrief,
    });

    if (dto.launchVariants === false) {
      return {
        competitorAd: ad,
        ...brief,
        orchestration: null,
        orchestrations: [],
      };
    }

    const aspectRatio =
      dto.aspectRatio ??
      (['9:16', '16:9', '1:1', '4:5'].includes(ad.aspectRatio)
        ? (ad.aspectRatio as '9:16' | '16:9' | '1:1' | '4:5')
        : '9:16');

    const requestedModes: Array<'ugc' | 'render' | 'video' | 'image'> = dto.modes?.length
      ? Array.from(new Set(dto.modes))
      : [dto.mode ?? 'ugc'];

    // Preserve the user's OWN product image by default; only reuse competitor thumbnail when explicitly opted in.
    const sourceMediaUrl = dto.useCompetitorMediaAsSource
      ? (ad.thumbnailUrl ?? undefined)
      : undefined;

    const orchestrations: Array<{
      mode: 'ugc' | 'render' | 'video' | 'image';
      job: Awaited<ReturnType<MediaGenerationService['orchestrateFourVariants']>>['job'];
      variants: Awaited<ReturnType<MediaGenerationService['orchestrateFourVariants']>>['variants'];
      deduplicated: boolean;
    }> = [];

    for (const mode of requestedModes) {
      const scopedIdempotencyKey = dto.idempotencyKey?.trim()
        ? requestedModes.length > 1
          ? `${dto.idempotencyKey.trim()}:${mode}`
          : dto.idempotencyKey.trim()
        : undefined;

      const result = await this.mediaGenerationService.orchestrateFourVariants(
        organizationId,
        userId,
        {
          mode,
          briefPrompt: brief.briefPrompt,
          projectId: dto.projectId,
          brandKitId: dto.brandKitId,
          productId: dto.productId,
          actorId: dto.actorId,
          actorName: dto.actorName,
          templateId: dto.templateId,
          preferredProviderSlug: dto.preferredProviderSlug,
          aspectRatio,
          sourceMediaUrl,
          styleBlueprint: {
            strategy: brief.styleBlueprint.strategy,
            pitchAngle: brief.styleBlueprint.pitchAngle ?? undefined,
            tone: brief.styleBlueprint.tone ?? undefined,
            visualStyle: brief.styleBlueprint.visualStyle ?? undefined,
            pacing: brief.styleBlueprint.pacing ?? undefined,
            ctaLabel: brief.styleBlueprint.ctaLabel ?? undefined,
            hookPattern: brief.styleBlueprint.hookPattern ?? undefined,
            scriptCadence: brief.styleBlueprint.scriptCadence ?? undefined,
          },
          idempotencyKey: scopedIdempotencyKey,
        },
        correlationId,
      );

      orchestrations.push({
        mode,
        job: result.job,
        variants: result.variants,
        deduplicated: result.deduplicated,
      });
    }

    const primary = orchestrations[0];
    return {
      competitorAd: ad,
      ...brief,
      orchestration: {
        job: primary.job,
        variants: primary.variants,
        deduplicated: primary.deduplicated,
      },
      orchestrations,
    };
  }

  private async probeWebsiteMetadata(url: string): Promise<{ ogImage: string | null }> {
    try {
      const response = await safeFetch(url, {
        httpsOnly: true,
        timeoutMs: 6000,
        headers: { 'User-Agent': 'AdCrexBot/1.0 (+https://adcrex.io)' },
      });
      if (!response.ok) {
        return { ogImage: null };
      }
      const html = (await response.text()).slice(0, 100_000);
      const match =
        html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ??
        html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
      if (match?.[1]) {
        const resolvedOg = new URL(match[1], url).toString();
        const verified = await validateExternalUrl(resolvedOg, { httpsOnly: true }).catch(
          () => null,
        );
        if (verified) {
          return { ogImage: verified.toString() };
        }
      }
      return { ogImage: null };
    } catch (err) {
      if (err instanceof BadRequestException) {
        throw err;
      }
      return { ogImage: null };
    }
  }
}

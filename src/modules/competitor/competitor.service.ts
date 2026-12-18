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
import type {
  CreateCompetitorAdDto,
  CreateCompetitorDto,
  RemixCompetitorAdDto,
} from './dto/competitor.dto';

export function buildCompetitorCounterBrief(ad: CompetitorAdEntity): {
  briefPrompt: string;
  counterAngles: Array<{ angle: string; headline: string; cta: string }>;
} {
  const hookExcerpt = ad.hook.trim().slice(0, 180);
  const briefPrompt = [
    `Counter-position "${ad.competitorName}" (${ad.platform} ${ad.formatLabel}) ad "${ad.title}".`,
    `Competitor hook observed: "${hookExcerpt}".`,
    `Deliver a sharper opening visual hook, stronger social proof, and clearer offer differentiation.`,
  ].join(' ');

  return {
    briefPrompt,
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
        cta: 'Claim Offer',
      },
    ],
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

    let safeThumb: string | null = null;
    if (dto.thumbnailUrl?.trim()) {
      const parsed = await validateExternalUrl(dto.thumbnailUrl.trim(), { httpsOnly: true });
      safeThumb = parsed.toString();
    }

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

    const brief = buildCompetitorCounterBrief(ad);
    if (dto.launchVariants === false) {
      return {
        competitorAd: ad,
        ...brief,
        orchestration: null,
      };
    }

    const aspectRatio =
      dto.aspectRatio ??
      (['9:16', '16:9', '1:1', '4:5'].includes(ad.aspectRatio)
        ? (ad.aspectRatio as '9:16' | '16:9' | '1:1' | '4:5')
        : '9:16');

    const orchestration = await this.mediaGenerationService.orchestrateFourVariants(
      organizationId,
      userId,
      {
        mode: dto.mode ?? 'ugc',
        briefPrompt: brief.briefPrompt,
        projectId: dto.projectId,
        brandKitId: dto.brandKitId,
        productId: dto.productId,
        preferredProviderSlug: dto.preferredProviderSlug,
        aspectRatio,
        sourceMediaUrl: ad.thumbnailUrl ?? undefined,
        idempotencyKey: dto.idempotencyKey,
      },
      correlationId,
    );

    return {
      competitorAd: ad,
      ...brief,
      orchestration,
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

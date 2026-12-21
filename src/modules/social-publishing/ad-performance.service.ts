import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { decryptSecret } from '../../common/security/crypto.util';
import { safeFetch } from '../../common/security/ssrf.util';
import type { AuthConfig } from '../../config/configuration';
import {
  AdCampaignEntity,
  AdCampaignMetricEntity,
  type AdPerformanceTag,
  SocialAccountEntity,
} from '../../database/entities/social-ads.entities';
import { MediaGenerationService } from '../media-generation/media-generation.service';
import type { AutoIterateCampaignDto, RecordAdMetricDto } from './dto/ad-performance.dto';
import {
  buildAutoIteratePlan,
  classifyAdPerformance,
  computeAdMetrics,
  computeMetricTrend,
} from './performance-analytics.util';

interface MetaInsightAction {
  action_type?: string;
  value?: string;
}

interface MetaInsightRow {
  date_start?: string;
  date_stop?: string;
  impressions?: string;
  clicks?: string;
  spend?: string;
  frequency?: string;
  actions?: MetaInsightAction[];
  action_values?: MetaInsightAction[];
  video_play_actions?: MetaInsightAction[];
  video_thruplay_watched_actions?: MetaInsightAction[];
}

interface TikTokReportRow {
  dimensions?: { stat_time_day?: string };
  metrics?: {
    impressions?: string;
    clicks?: string;
    spend?: string;
    conversion?: string;
    complete_payment_value?: string;
    video_views_p25?: string;
    video_watched_6s?: string;
    frequency?: string;
  };
}

function sumActionValues(rows: MetaInsightAction[] | undefined, types: string[]): number {
  if (!Array.isArray(rows)) return 0;
  let total = 0;
  for (const row of rows) {
    if (row.action_type && types.includes(row.action_type)) {
      total += Number(row.value) || 0;
    }
  }
  return total;
}

function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

@Injectable()
export class AdPerformanceService {
  private readonly authConfig: AuthConfig;

  constructor(
    @InjectRepository(AdCampaignEntity)
    private readonly campaignRepo: Repository<AdCampaignEntity>,
    @InjectRepository(AdCampaignMetricEntity)
    private readonly metricRepo: Repository<AdCampaignMetricEntity>,
    @InjectRepository(SocialAccountEntity)
    private readonly accountRepo: Repository<SocialAccountEntity>,
    private readonly mediaGenerationService: MediaGenerationService,
    configService: ConfigService,
  ) {
    this.authConfig = configService.getOrThrow<AuthConfig>('auth');
  }

  async recordMetric(
    organizationId: string,
    campaignId: string,
    userId: string,
    dto: RecordAdMetricDto,
  ) {
    const campaign = await this.findCampaignOrThrow(organizationId, campaignId);
    const account = campaign.socialAccountId
      ? await this.accountRepo.findOne({
          where: { id: campaign.socialAccountId, organizationId },
        })
      : null;

    const previous = await this.metricRepo.findOne({
      where: { organizationId, campaignId },
      order: { dateEnd: 'DESC', createdAt: 'DESC' },
    });

    const computed = computeAdMetrics(dto);
    const tag = classifyAdPerformance(computed, previous);

    const saved = await this.metricRepo.save(
      this.metricRepo.create({
        organizationId,
        campaignId,
        platform: account?.platform ?? 'meta',
        dateStart: dto.dateStart.slice(0, 10),
        dateEnd: dto.dateEnd.slice(0, 10),
        impressions: computed.impressions,
        clicks: computed.clicks,
        videoViews3s: computed.videoViews3s,
        videoThruPlays: computed.videoThruPlays,
        conversions: computed.conversions,
        spendCents: computed.spendCents,
        revenueCents: computed.revenueCents,
        frequency: computed.frequency.toFixed(2),
        ctrPct: computed.ctrPct.toFixed(4),
        hookRatePct: computed.hookRatePct.toFixed(4),
        holdRatePct: computed.holdRatePct.toFixed(4),
        roas: computed.roas.toFixed(4),
        cpaCents: computed.cpaCents,
        performanceTag: tag,
        source: dto.source ?? 'manual',
        rawPayloadJson: null,
        createdBy: userId,
        updatedBy: userId,
      }),
    );

    const trend = computeMetricTrend(computed, previous);
    const recommendation = buildAutoIteratePlan(campaign, saved, previous);

    return {
      metric: saved,
      trend,
      recommendation,
    };
  }

  async syncCampaignMetricsFromPlatform(
    organizationId: string,
    campaignId: string,
    userId: string,
  ) {
    const campaign = await this.findCampaignOrThrow(organizationId, campaignId);
    if (!campaign.socialAccountId) {
      throw new BadRequestException(
        'Campaign is not linked to a social account. Link an account or record metrics manually.',
      );
    }
    if (!campaign.externalCampaignId) {
      throw new BadRequestException(
        'Campaign does not have an externalCampaignId yet. Publish it or record metrics manually.',
      );
    }

    const account = await this.accountRepo.findOne({
      where: { id: campaign.socialAccountId, organizationId },
    });
    if (!account || !account.isConnected || !account.accessTokenEnc) {
      throw new BadRequestException(
        'Linked social account is disconnected or missing an access token.',
      );
    }

    const accessToken = decryptSecret(account.accessTokenEnc, this.authConfig.tokenEncryptionKey);
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000);
    const dateStart = formatIsoDate(startDate);
    const dateEnd = formatIsoDate(endDate);

    let rawInput: {
      dateStart: string;
      dateEnd: string;
      impressions: number;
      clicks: number;
      videoViews3s: number;
      videoThruPlays: number;
      conversions: number;
      spendCents: number;
      revenueCents: number;
      frequency: number;
      source: 'meta_api' | 'tiktok_api';
      rawPayload: Record<string, unknown>;
    };

    if (account.platform === 'meta' || account.platform === 'instagram') {
      rawInput = await this.fetchMetaInsights(
        campaign.externalCampaignId,
        accessToken,
        dateStart,
        dateEnd,
      );
    } else if (account.platform === 'tiktok') {
      if (!account.externalAccountId) {
        throw new BadRequestException(
          'TikTok advertiser externalAccountId is missing on the connected social account.',
        );
      }
      rawInput = await this.fetchTikTokInsights(
        account.externalAccountId,
        campaign.externalCampaignId,
        accessToken,
        dateStart,
        dateEnd,
      );
    } else {
      throw new BadRequestException(
        `Automated insights sync is currently supported for meta, instagram, and tiktok (got "${account.platform}").`,
      );
    }

    const previous = await this.metricRepo.findOne({
      where: { organizationId, campaignId },
      order: { dateEnd: 'DESC', createdAt: 'DESC' },
    });

    const computed = computeAdMetrics(rawInput);
    const tag = classifyAdPerformance(computed, previous);

    const saved = await this.metricRepo.save(
      this.metricRepo.create({
        organizationId,
        campaignId,
        platform: account.platform,
        dateStart: rawInput.dateStart,
        dateEnd: rawInput.dateEnd,
        impressions: computed.impressions,
        clicks: computed.clicks,
        videoViews3s: computed.videoViews3s,
        videoThruPlays: computed.videoThruPlays,
        conversions: computed.conversions,
        spendCents: computed.spendCents,
        revenueCents: computed.revenueCents,
        frequency: computed.frequency.toFixed(2),
        ctrPct: computed.ctrPct.toFixed(4),
        hookRatePct: computed.hookRatePct.toFixed(4),
        holdRatePct: computed.holdRatePct.toFixed(4),
        roas: computed.roas.toFixed(4),
        cpaCents: computed.cpaCents,
        performanceTag: tag,
        source: rawInput.source,
        rawPayloadJson: rawInput.rawPayload,
        createdBy: userId,
        updatedBy: userId,
      }),
    );

    return {
      metric: saved,
      trend: computeMetricTrend(computed, previous),
      recommendation: buildAutoIteratePlan(campaign, saved, previous),
    };
  }

  async getCampaignMetrics(organizationId: string, campaignId: string) {
    const campaign = await this.findCampaignOrThrow(organizationId, campaignId);
    const history = await this.metricRepo.find({
      where: { organizationId, campaignId },
      order: { dateEnd: 'DESC', createdAt: 'DESC' },
      take: 30,
    });

    const latest = history[0] ?? null;
    const previous = history[1] ?? null;

    if (!latest) {
      return {
        campaign,
        latest: null,
        previous: null,
        trend: computeMetricTrend(
          { ctrPct: 0, roas: 0, hookRatePct: 0, frequency: 0 },
          null,
        ),
        recommendation: null,
        history: [],
      };
    }

    const trend = computeMetricTrend(
      {
        ctrPct: Number(latest.ctrPct) || 0,
        roas: Number(latest.roas) || 0,
        hookRatePct: Number(latest.hookRatePct) || 0,
        frequency: Number(latest.frequency) || 0,
      },
      previous,
    );

    return {
      campaign,
      latest,
      previous,
      trend,
      recommendation: buildAutoIteratePlan(campaign, latest, previous),
      history,
    };
  }

  async getWorkspacePerformanceSummary(organizationId: string) {
    const campaigns = await this.campaignRepo.find({
      where: { organizationId },
      order: { updatedAt: 'DESC' },
    });

    const metrics = await this.metricRepo.find({
      where: { organizationId },
      order: { dateEnd: 'DESC', createdAt: 'DESC' },
    });

    const latestByCampaign = new Map<string, AdCampaignMetricEntity>();
    const previousByCampaign = new Map<string, AdCampaignMetricEntity>();

    for (const m of metrics) {
      if (!latestByCampaign.has(m.campaignId)) {
        latestByCampaign.set(m.campaignId, m);
      } else if (!previousByCampaign.has(m.campaignId)) {
        previousByCampaign.set(m.campaignId, m);
      }
    }

    const tagCounts: Record<AdPerformanceTag, number> = {
      winner: 0,
      promising: 0,
      fatigue: 0,
      underperforming: 0,
      learning: 0,
    };

    let totalImpressions = 0;
    let totalClicks = 0;
    let totalConversions = 0;
    let totalSpendCents = 0;
    let totalRevenueCents = 0;

    const summarized = campaigns
      .map((campaign) => {
        const latest = latestByCampaign.get(campaign.id) ?? null;
        const previous = previousByCampaign.get(campaign.id) ?? null;
        if (!latest) {
          return {
            campaignId: campaign.id,
            campaignName: campaign.campaignName,
            status: campaign.status,
            latestMetric: null,
            performanceTag: null as AdPerformanceTag | null,
            recommendation: null,
          };
        }

        tagCounts[latest.performanceTag] += 1;
        totalImpressions += latest.impressions;
        totalClicks += latest.clicks;
        totalConversions += latest.conversions;
        totalSpendCents += latest.spendCents;
        totalRevenueCents += latest.revenueCents;

        return {
          campaignId: campaign.id,
          campaignName: campaign.campaignName,
          status: campaign.status,
          latestMetric: latest,
          performanceTag: latest.performanceTag,
          recommendation: buildAutoIteratePlan(campaign, latest, previous),
        };
      })
      .sort((a, b) => {
        const roasA = a.latestMetric ? Number(a.latestMetric.roas) || 0 : -1;
        const roasB = b.latestMetric ? Number(b.latestMetric.roas) || 0 : -1;
        return roasB - roasA;
      });

    const overallRoas =
      totalSpendCents > 0 ? Math.round((totalRevenueCents / totalSpendCents) * 10000) / 10000 : 0;
    const overallCtrPct =
      totalImpressions > 0 ? Math.round((totalClicks / totalImpressions) * 1000000) / 10000 : 0;

    return {
      totals: {
        campaignCount: campaigns.length,
        trackedCampaignCount: latestByCampaign.size,
        impressions: totalImpressions,
        clicks: totalClicks,
        conversions: totalConversions,
        spendCents: totalSpendCents,
        revenueCents: totalRevenueCents,
        roas: overallRoas,
        ctrPct: overallCtrPct,
      },
      tagCounts,
      winners: summarized.filter((c) => c.performanceTag === 'winner'),
      fatigued: summarized.filter((c) => c.performanceTag === 'fatigue'),
      underperforming: summarized.filter((c) => c.performanceTag === 'underperforming'),
      campaigns: summarized,
    };
  }

  async autoIterateCampaign(
    organizationId: string,
    campaignId: string,
    userId: string,
    dto: AutoIterateCampaignDto,
    correlationId?: string,
  ) {
    const campaign = await this.findCampaignOrThrow(organizationId, campaignId);
    const history = await this.metricRepo.find({
      where: { organizationId, campaignId },
      order: { dateEnd: 'DESC', createdAt: 'DESC' },
      take: 2,
    });

    const latestMetric = history[0];
    if (!latestMetric) {
      throw new BadRequestException(
        'No performance metrics found for this campaign yet. Record or sync metrics before auto-iterating.',
      );
    }

    const previousMetric = history[1] ?? null;
    const recommendation = buildAutoIteratePlan(
      campaign,
      latestMetric,
      previousMetric,
      dto.strategy,
      dto.customBrief,
    );

    const requestedModes =
      dto.modes && dto.modes.length > 0 ? dto.modes : [dto.mode ?? 'ugc'];

    const orchestrations: Array<{
      mode: 'image' | 'video' | 'ugc' | 'render';
      result: Awaited<ReturnType<MediaGenerationService['orchestrateFourVariants']>>;
    }> = [];

    for (const mode of requestedModes) {
      const scopedKey = dto.idempotencyKey?.trim()
        ? `${dto.idempotencyKey.trim()}:${mode}`
        : undefined;

      const result = await this.mediaGenerationService.orchestrateFourVariants(
        organizationId,
        userId,
        {
          briefPrompt: recommendation.briefPrompt,
          mode,
          aspectRatio: dto.aspectRatio ?? '9:16',
          projectId: dto.projectId ?? campaign.projectId ?? undefined,
          brandKitId: dto.brandKitId,
          productId: dto.productId,
          actorId: dto.actorId,
          actorName: dto.actorName,
          templateId: dto.templateId,
          styleBlueprint: recommendation.styleBlueprint,
          idempotencyKey: scopedKey,
        },
        correlationId,
      );

      orchestrations.push({ mode, result });
    }

    return {
      campaign,
      latestMetric,
      recommendation,
      orchestration: orchestrations[0]?.result ?? null,
      orchestrations,
    };
  }

  private async findCampaignOrThrow(
    organizationId: string,
    campaignId: string,
  ): Promise<AdCampaignEntity> {
    const campaign = await this.campaignRepo.findOne({
      where: { id: campaignId, organizationId },
    });
    if (!campaign) {
      throw new NotFoundException('Ad campaign not found in this workspace.');
    }
    return campaign;
  }

  private async fetchMetaInsights(
    externalCampaignId: string,
    accessToken: string,
    dateStart: string,
    dateEnd: string,
  ) {
    const params = new URLSearchParams({
      fields:
        'impressions,clicks,spend,frequency,actions,action_values,video_play_actions,video_thruplay_watched_actions',
      time_range: JSON.stringify({ since: dateStart, until: dateEnd }),
      access_token: accessToken,
    });
    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(externalCampaignId)}/insights?${params.toString()}`;

    const res = await safeFetch(url, {
      method: 'GET',
      httpsOnly: true,
      timeoutMs: 10_000,
    });

    if (!res.ok) {
      throw new ServiceUnavailableException(
        `Meta Ads insights sync failed with HTTP ${res.status}.`,
      );
    }

    const payload = (await res.json()) as { data?: MetaInsightRow[] };
    const row = payload.data?.[0];
    if (!row) {
      throw new BadRequestException(
        'Meta Ads returned no insight rows for this campaign in the last 7 days.',
      );
    }

    const purchaseTypes = ['purchase', 'omni_purchase', 'offsite_conversion.fb_pixel_purchase'];
    const conversions = sumActionValues(row.actions, purchaseTypes);
    const revenueDollars = sumActionValues(row.action_values, purchaseTypes);
    const spendDollars = Number(row.spend) || 0;
    const videoViews3s = sumActionValues(row.video_play_actions, ['video_view']);
    const videoThruPlays = sumActionValues(row.video_thruplay_watched_actions, ['video_view']);

    return {
      dateStart: row.date_start || dateStart,
      dateEnd: row.date_stop || dateEnd,
      impressions: Number(row.impressions) || 0,
      clicks: Number(row.clicks) || 0,
      videoViews3s: Math.round(videoViews3s),
      videoThruPlays: Math.round(videoThruPlays),
      conversions: Math.round(conversions),
      spendCents: Math.round(spendDollars * 100),
      revenueCents: Math.round(revenueDollars * 100),
      frequency: Number(row.frequency) || 0,
      source: 'meta_api' as const,
      rawPayload: row as unknown as Record<string, unknown>,
    };
  }

  private async fetchTikTokInsights(
    advertiserId: string,
    externalCampaignId: string,
    accessToken: string,
    dateStart: string,
    dateEnd: string,
  ) {
    const params = new URLSearchParams({
      advertiser_id: advertiserId,
      report_type: 'BASIC',
      data_level: 'AUCTION_CAMPAIGN',
      dimensions: JSON.stringify(['campaign_id']),
      metrics: JSON.stringify([
        'impressions',
        'clicks',
        'spend',
        'conversion',
        'complete_payment_value',
        'video_watched_6s',
        'frequency',
      ]),
      start_date: dateStart,
      end_date: dateEnd,
      filtering: JSON.stringify([
        {
          field_name: 'campaign_ids',
          filter_type: 'IN',
          filter_value: JSON.stringify([externalCampaignId]),
        },
      ]),
    });

    const url = `https://business-api.tiktok.com/open_api/v1.3/report/integrated/get/?${params.toString()}`;
    const res = await safeFetch(url, {
      method: 'GET',
      httpsOnly: true,
      timeoutMs: 10_000,
      headers: {
        'Access-Token': accessToken,
      },
    });

    if (!res.ok) {
      throw new ServiceUnavailableException(
        `TikTok Ads insights sync failed with HTTP ${res.status}.`,
      );
    }

    const payload = (await res.json()) as { data?: { list?: TikTokReportRow[] } };
    const row = payload.data?.list?.[0];
    if (!row?.metrics) {
      throw new BadRequestException(
        'TikTok Ads returned no insight rows for this campaign in the last 7 days.',
      );
    }

    const m = row.metrics;
    return {
      dateStart,
      dateEnd,
      impressions: Number(m.impressions) || 0,
      clicks: Number(m.clicks) || 0,
      videoViews3s: Number(m.video_watched_6s) || 0,
      videoThruPlays: Number(m.video_watched_6s) || 0,
      conversions: Number(m.conversion) || 0,
      spendCents: Math.round((Number(m.spend) || 0) * 100),
      revenueCents: Math.round((Number(m.complete_payment_value) || 0) * 100),
      frequency: Number(m.frequency) || 0,
      source: 'tiktok_api' as const,
      rawPayload: row as unknown as Record<string, unknown>,
    };
  }
}

import type {
  AdCampaignEntity,
  AdCampaignMetricEntity,
  AdPerformanceTag,
} from '../../database/entities/social-ads.entities';

export interface RawAdMetricInput {
  impressions: number;
  clicks: number;
  videoViews3s?: number;
  videoThruPlays?: number;
  conversions: number;
  spendCents: number;
  revenueCents: number;
  frequency?: number;
}

export interface ComputedAdMetrics {
  impressions: number;
  clicks: number;
  videoViews3s: number;
  videoThruPlays: number;
  conversions: number;
  spendCents: number;
  revenueCents: number;
  frequency: number;
  ctrPct: number;
  hookRatePct: number;
  holdRatePct: number;
  roas: number;
  cpaCents: number;
}

export interface AdMetricTrend {
  hasPrevious: boolean;
  ctrDeltaPct: number | null;
  roasDelta: number | null;
  hookRateDeltaPct: number | null;
  frequencyDelta: number | null;
  ctrDropRatioPct: number | null;
}

export interface AutoIterateStyleBlueprint {
  strategy: 'same_style' | 'counter';
  pitchAngle: string;
  tone: string;
  visualStyle: string;
  pacing: string;
  ctaLabel: string;
  hookPattern: string;
  scriptCadence: string;
}

export interface AutoIterateRecommendation {
  action: 'scale_winner' | 'refresh_hook' | 'replace_creative' | 'keep_learning';
  recommendedStrategy: 'same_style' | 'counter';
  performanceTag: AdPerformanceTag;
  reason: string;
  trend: AdMetricTrend;
  briefPrompt: string;
  styleBlueprint: AutoIterateStyleBlueprint;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function computeAdMetrics(input: RawAdMetricInput): ComputedAdMetrics {
  const impressions = Math.max(0, Math.round(input.impressions));
  const clicks = Math.max(0, Math.round(input.clicks));
  const videoViews3s = Math.max(0, Math.round(input.videoViews3s ?? 0));
  const videoThruPlays = Math.max(0, Math.round(input.videoThruPlays ?? 0));
  const conversions = Math.max(0, Math.round(input.conversions));
  const spendCents = Math.max(0, Math.round(input.spendCents));
  const revenueCents = Math.max(0, Math.round(input.revenueCents));
  const frequency = roundTo(Math.max(0, Number(input.frequency ?? 0)), 2);

  const ctrPct = impressions > 0 ? roundTo((clicks / impressions) * 100, 4) : 0;
  const hookRatePct = impressions > 0 ? roundTo((videoViews3s / impressions) * 100, 4) : 0;
  const holdRatePct =
    videoViews3s > 0
      ? roundTo((videoThruPlays / videoViews3s) * 100, 4)
      : impressions > 0
        ? roundTo((videoThruPlays / impressions) * 100, 4)
        : 0;
  const roas = spendCents > 0 ? roundTo(revenueCents / spendCents, 4) : 0;
  const cpaCents = conversions > 0 ? Math.round(spendCents / conversions) : 0;

  return {
    impressions,
    clicks,
    videoViews3s,
    videoThruPlays,
    conversions,
    spendCents,
    revenueCents,
    frequency,
    ctrPct,
    hookRatePct,
    holdRatePct,
    roas,
    cpaCents,
  };
}

export function computeMetricTrend(
  current: Pick<ComputedAdMetrics, 'ctrPct' | 'roas' | 'hookRatePct' | 'frequency'>,
  previous?: Pick<AdCampaignMetricEntity, 'ctrPct' | 'roas' | 'hookRatePct' | 'frequency'> | null,
): AdMetricTrend {
  if (!previous) {
    return {
      hasPrevious: false,
      ctrDeltaPct: null,
      roasDelta: null,
      hookRateDeltaPct: null,
      frequencyDelta: null,
      ctrDropRatioPct: null,
    };
  }

  const prevCtr = Number(previous.ctrPct) || 0;
  const prevRoas = Number(previous.roas) || 0;
  const prevHook = Number(previous.hookRatePct) || 0;
  const prevFreq = Number(previous.frequency) || 0;

  const ctrDeltaPct = roundTo(current.ctrPct - prevCtr, 4);
  const roasDelta = roundTo(current.roas - prevRoas, 4);
  const hookRateDeltaPct = roundTo(current.hookRatePct - prevHook, 4);
  const frequencyDelta = roundTo(current.frequency - prevFreq, 2);
  const ctrDropRatioPct =
    prevCtr > 0 && current.ctrPct < prevCtr
      ? roundTo(((prevCtr - current.ctrPct) / prevCtr) * 100, 2)
      : 0;

  return {
    hasPrevious: true,
    ctrDeltaPct,
    roasDelta,
    hookRateDeltaPct,
    frequencyDelta,
    ctrDropRatioPct,
  };
}

export function classifyAdPerformance(
  metrics: ComputedAdMetrics,
  previous?: Pick<AdCampaignMetricEntity, 'ctrPct' | 'roas' | 'hookRatePct' | 'frequency'> | null,
): AdPerformanceTag {
  // Insufficient volume to judge reliably
  if (metrics.impressions < 1000 && metrics.spendCents < 2000) {
    return 'learning';
  }

  const trend = computeMetricTrend(metrics, previous);
  const ctrDropped = trend.ctrDropRatioPct !== null && trend.ctrDropRatioPct >= 25;

  // Creative fatigue: audience frequency high or significant CTR decay vs previous period
  if ((metrics.frequency >= 3.0 && ctrDropped) || metrics.frequency >= 4.0) {
    return 'fatigue';
  }
  if (ctrDropped && metrics.roas < 2.0) {
    return 'fatigue';
  }

  // Winning creative: strong ROAS or strong CTR + conversions
  if (
    (metrics.roas >= 2.5 && (metrics.conversions >= 3 || metrics.ctrPct >= 1.5)) ||
    (metrics.ctrPct >= 2.8 && metrics.conversions >= 5 && metrics.roas >= 1.8)
  ) {
    return 'winner';
  }

  // Clear underperformer
  if (
    (metrics.spendCents >= 5000 && metrics.roas < 1.0 && metrics.ctrPct < 1.0) ||
    (metrics.impressions >= 5000 && metrics.ctrPct < 0.7)
  ) {
    return 'underperforming';
  }

  // Promising creative worth optimizing
  if (metrics.roas >= 1.5 || metrics.ctrPct >= 1.4 || metrics.hookRatePct >= 28) {
    return 'promising';
  }

  return 'learning';
}

export function buildAutoIteratePlan(
  campaign: Pick<AdCampaignEntity, 'campaignName' | 'objective' | 'creativeConfigJson'>,
  latestMetric: AdCampaignMetricEntity,
  previousMetric?: AdCampaignMetricEntity | null,
  strategyOverride?: 'same_style' | 'counter',
  customBrief?: string,
): AutoIterateRecommendation {
  const computed: ComputedAdMetrics = {
    impressions: latestMetric.impressions,
    clicks: latestMetric.clicks,
    videoViews3s: latestMetric.videoViews3s,
    videoThruPlays: latestMetric.videoThruPlays,
    conversions: latestMetric.conversions,
    spendCents: latestMetric.spendCents,
    revenueCents: latestMetric.revenueCents,
    frequency: Number(latestMetric.frequency) || 0,
    ctrPct: Number(latestMetric.ctrPct) || 0,
    hookRatePct: Number(latestMetric.hookRatePct) || 0,
    holdRatePct: Number(latestMetric.holdRatePct) || 0,
    roas: Number(latestMetric.roas) || 0,
    cpaCents: latestMetric.cpaCents,
  };

  const trend = computeMetricTrend(computed, previousMetric);
  const tag = latestMetric.performanceTag;
  const creativeCfg = (campaign.creativeConfigJson ?? {}) as Record<string, unknown>;
  const existingHook =
    typeof creativeCfg.headline === 'string' && creativeCfg.headline.trim()
      ? creativeCfg.headline.trim()
      : null;
  const existingCta =
    typeof creativeCfg.ctaLabel === 'string' && creativeCfg.ctaLabel.trim()
      ? creativeCfg.ctaLabel.trim()
      : 'Shop Now';

  let action: AutoIterateRecommendation['action'] = 'keep_learning';
  let recommendedStrategy: 'same_style' | 'counter' = 'same_style';
  let reason = 'Creative is still gathering signal. Test balanced hook variations.';

  if (tag === 'winner') {
    action = 'scale_winner';
    recommendedStrategy = 'same_style';
    reason = `Winner detected (ROAS ${computed.roas.toFixed(2)}x, CTR ${computed.ctrPct.toFixed(2)}%). Cloning the winning pitch structure with fresh hook variations to scale spend.`;
  } else if (tag === 'fatigue') {
    action = 'refresh_hook';
    recommendedStrategy = 'counter';
    reason = `Creative fatigue detected (frequency ${computed.frequency.toFixed(2)}, CTR delta ${trend.ctrDeltaPct?.toFixed(2) ?? 'n/a'}%). Generating pattern-interrupt hooks and fresh visual angles.`;
  } else if (tag === 'underperforming') {
    action = 'replace_creative';
    recommendedStrategy = 'counter';
    reason = `Underperforming creative (ROAS ${computed.roas.toFixed(2)}x, CTR ${computed.ctrPct.toFixed(2)}%). Pivoting to a sharper problem-agitate-solve counter-angle.`;
  } else if (tag === 'promising') {
    action = 'refresh_hook';
    recommendedStrategy = 'same_style';
    reason = `Promising signal (ROAS ${computed.roas.toFixed(2)}x, hook rate ${computed.hookRatePct.toFixed(1)}%). Keeping the core pitch while testing higher-retention openings.`;
  }

  const finalStrategy = strategyOverride ?? recommendedStrategy;

  const briefLines = [
    customBrief?.trim() ||
      `Iterate ad creative for campaign "${campaign.campaignName}" (objective: ${campaign.objective}).`,
    `Latest performance: ROAS ${computed.roas.toFixed(2)}x, CTR ${computed.ctrPct.toFixed(2)}%, Hook Rate ${computed.hookRatePct.toFixed(1)}%, Hold Rate ${computed.holdRatePct.toFixed(1)}%, Frequency ${computed.frequency.toFixed(2)}, Conversions ${computed.conversions}.`,
    existingHook ? `Previous winning/active hook reference: "${existingHook}".` : '',
    finalStrategy === 'same_style'
      ? 'Keep the proven pitch rhythm and structure while creating 4 distinct opening hooks and visual variations.'
      : 'Break ad fatigue with sharply contrasting opening hooks, new visual pacing, and stronger proof/offer contrast.',
  ].filter(Boolean);

  const styleBlueprint: AutoIterateStyleBlueprint =
    finalStrategy === 'same_style'
      ? {
          strategy: 'same_style',
          pitchAngle:
            tag === 'winner'
              ? 'Scale proven winning angle with fresh hooks'
              : 'Refine promising angle for higher retention',
          tone: 'Confident, native UGC direct-response',
          visualStyle: 'Match winning framing with fresh first-2-second pattern variations',
          pacing: 'Fast, punchy cuts every 1.5-2.5s',
          ctaLabel: existingCta,
          hookPattern: existingHook
            ? `Preserve core promise of "${existingHook.slice(0, 120)}" with stronger curiosity`
            : 'Open with immediate proof or bold benefit claim in first 2 seconds',
          scriptCadence: 'Hook (0-3s) -> Quick proof (3-7s) -> Benefit payoff (7-12s) -> CTA (12-15s)',
        }
      : {
          strategy: 'counter',
          pitchAngle:
            tag === 'fatigue'
              ? 'Anti-fatigue pattern-interrupt pivot'
              : 'Problem-agitate-solve counter angle',
          tone: 'Bold, contrarian, high-contrast direct-response',
          visualStyle: 'Fresh camera angle, bold caption contrast, distinct B-roll rhythm',
          pacing: 'Rapid scroll-stopping opening (0-1.5s) then clear demo pacing',
          ctaLabel: existingCta,
          hookPattern: 'Challenge viewer assumptions immediately and contrast before vs. after',
          scriptCadence: 'Pattern interrupt (0-2s) -> Pain point (2-6s) -> Demo proof (6-11s) -> Clear CTA (11-15s)',
        };

  return {
    action,
    recommendedStrategy,
    performanceTag: tag,
    reason,
    trend,
    briefPrompt: briefLines.join(' ').slice(0, 1900),
    styleBlueprint,
  };
}

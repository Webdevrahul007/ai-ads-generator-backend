import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type {
  AdCampaignEntity,
  AdCampaignMetricEntity,
} from '../../database/entities/social-ads.entities';
import { AdPerformanceService } from './ad-performance.service';
import {
  buildAutoIteratePlan,
  classifyAdPerformance,
  computeAdMetrics,
  computeMetricTrend,
} from './performance-analytics.util';

const baseCampaign = {
  id: 'camp-1',
  organizationId: 'org-1',
  projectId: 'proj-1',
  socialAccountId: 'acct-1',
  campaignName: 'Summer Glow Reels',
  objective: 'conversions',
  status: 'active',
  creativeConfigJson: {
    headline: 'Brighter skin in 14 days',
    ctaLabel: 'Get 20% Off',
  },
} as unknown as AdCampaignEntity;

test('computeAdMetrics calculates CTR, hook rate, hold rate, ROAS, and CPA accurately', () => {
  const result = computeAdMetrics({
    impressions: 10000,
    clicks: 250,
    videoViews3s: 3200,
    videoThruPlays: 960,
    conversions: 10,
    spendCents: 20000,
    revenueCents: 60000,
    frequency: 1.84,
  });

  assert.equal(result.ctrPct, 2.5);
  assert.equal(result.hookRatePct, 32);
  assert.equal(result.holdRatePct, 30);
  assert.equal(result.roas, 3);
  assert.equal(result.cpaCents, 2000);
  assert.equal(result.frequency, 1.84);
});

test('classifyAdPerformance tags winner, fatigue, underperforming, promising, and learning', () => {
  const learning = classifyAdPerformance(
    computeAdMetrics({
      impressions: 400,
      clicks: 10,
      conversions: 0,
      spendCents: 500,
      revenueCents: 0,
    }),
  );
  assert.equal(learning, 'learning');

  const winner = classifyAdPerformance(
    computeAdMetrics({
      impressions: 12000,
      clicks: 300,
      conversions: 8,
      spendCents: 15000,
      revenueCents: 52500,
      frequency: 1.6,
    }),
  );
  assert.equal(winner, 'winner');

  const fatigued = classifyAdPerformance(
    computeAdMetrics({
      impressions: 15000,
      clicks: 150,
      conversions: 2,
      spendCents: 12000,
      revenueCents: 15000,
      frequency: 3.4,
    }),
    { ctrPct: '2.0000', roas: '2.4000', hookRatePct: '30.0000', frequency: '1.80' },
  );
  assert.equal(fatigued, 'fatigue');

  const underperforming = classifyAdPerformance(
    computeAdMetrics({
      impressions: 10000,
      clicks: 50,
      conversions: 0,
      spendCents: 10000,
      revenueCents: 0,
      frequency: 1.5,
    }),
  );
  assert.equal(underperforming, 'underperforming');

  const promising = classifyAdPerformance(
    computeAdMetrics({
      impressions: 5000,
      clicks: 90,
      conversions: 1,
      spendCents: 5000,
      revenueCents: 8500,
      frequency: 1.2,
    }),
  );
  assert.equal(promising, 'promising');
});

test('computeMetricTrend and buildAutoIteratePlan pick same_style for winner and counter for fatigue', () => {
  const prev = {
    ctrPct: '2.5000',
    roas: '3.0000',
    hookRatePct: '35.0000',
    frequency: '1.50',
  } as AdCampaignMetricEntity;

  const winnerMetric = {
    ...prev,
    impressions: 10000,
    clicks: 280,
    videoViews3s: 3600,
    videoThruPlays: 1100,
    conversions: 12,
    spendCents: 15000,
    revenueCents: 54000,
    ctrPct: '2.8000',
    roas: '3.6000',
    hookRatePct: '36.0000',
    holdRatePct: '30.5556',
    frequency: '1.70',
    cpaCents: 1250,
    performanceTag: 'winner',
  } as AdCampaignMetricEntity;

  const winnerPlan = buildAutoIteratePlan(baseCampaign, winnerMetric, prev);
  assert.equal(winnerPlan.action, 'scale_winner');
  assert.equal(winnerPlan.recommendedStrategy, 'same_style');
  assert.equal(winnerPlan.styleBlueprint.strategy, 'same_style');

  const fatigueMetric = {
    ...winnerMetric,
    ctrPct: '1.1000',
    roas: '1.2000',
    frequency: '3.50',
    performanceTag: 'fatigue',
  } as AdCampaignMetricEntity;

  const trend = computeMetricTrend(
    { ctrPct: 1.1, roas: 1.2, hookRatePct: 22, frequency: 3.5 },
    prev,
  );
  assert.equal(trend.hasPrevious, true);
  assert.equal(trend.ctrDropRatioPct, 56);

  const fatiguePlan = buildAutoIteratePlan(baseCampaign, fatigueMetric, prev);
  assert.equal(fatiguePlan.action, 'refresh_hook');
  assert.equal(fatiguePlan.recommendedStrategy, 'counter');
  assert.equal(fatiguePlan.styleBlueprint.strategy, 'counter');
});

test('AdPerformanceService autoIterateCampaign launches 4 variants and enforces org isolation', async () => {
  const orchestratedCalls: Array<Record<string, unknown>> = [];
  const savedMetrics: Array<Record<string, unknown>> = [];

  const service = new AdPerformanceService(
    {
      findOne: async ({ where }: { where: { id: string; organizationId: string } }) =>
        where.id === 'camp-1' && where.organizationId === 'org-1' ? baseCampaign : null,
      find: async () => [baseCampaign],
    } as never,
    {
      findOne: async ({ where }: { where: { campaignId: string; organizationId: string } }) =>
        where.campaignId === 'camp-1' && where.organizationId === 'org-1' ? null : null,
      find: async ({ where }: { where: { campaignId?: string; organizationId: string } }) =>
        where.organizationId === 'org-1' && (!where.campaignId || where.campaignId === 'camp-1')
          ? [
              {
                id: 'm-1',
                organizationId: 'org-1',
                campaignId: 'camp-1',
                impressions: 20000,
                clicks: 500,
                videoViews3s: 6000,
                videoThruPlays: 2000,
                conversions: 15,
                spendCents: 20000,
                revenueCents: 72000,
                frequency: '1.80',
                ctrPct: '2.5000',
                hookRatePct: '30.0000',
                holdRatePct: '33.3333',
                roas: '3.6000',
                cpaCents: 1333,
                performanceTag: 'winner',
              } as AdCampaignMetricEntity,
            ]
          : [],
      create: (data: Record<string, unknown>) => ({ id: 'm-new', ...data }),
      save: async (data: Record<string, unknown>) => {
        savedMetrics.push(data);
        return data;
      },
    } as never,
    {
      findOne: async () => ({ id: 'acct-1', organizationId: 'org-1', platform: 'meta' }),
    } as never,
    {
      orchestrateFourVariants: async (
        orgId: string,
        userId: string,
        dto: Record<string, unknown>,
      ) => {
        orchestratedCalls.push({ orgId, userId, ...dto });
        return { job: { id: `job-${orchestratedCalls.length}` }, variants: [], deduplicated: false };
      },
    } as never,
    {
      getOrThrow: () => ({ tokenEncryptionKey: '0'.repeat(64) }),
    } as never,
  );

  // Tenant isolation
  await assert.rejects(
    () => service.autoIterateCampaign('org-other', 'camp-1', 'u-1', { mode: 'ugc' }),
    NotFoundException,
  );

  // Multi-mode winner auto-iterate
  const result = await service.autoIterateCampaign('org-1', 'camp-1', 'u-1', {
    modes: ['ugc', 'image'],
    idempotencyKey: 'iter-1',
    actorId: 'actor-1',
    actorName: 'Maya',
  });

  assert.equal(result.recommendation.recommendedStrategy, 'same_style');
  assert.equal(result.orchestrations.length, 2);
  assert.equal(orchestratedCalls[0].mode, 'ugc');
  assert.equal(orchestratedCalls[0].idempotencyKey, 'iter-1:ugc');
  assert.equal(orchestratedCalls[1].mode, 'image');
  assert.equal(orchestratedCalls[1].idempotencyKey, 'iter-1:image');

  // Record metric persists computed values
  const recorded = await service.recordMetric('org-1', 'camp-1', 'u-1', {
    dateStart: '2026-12-01',
    dateEnd: '2026-12-07',
    impressions: 10000,
    clicks: 300,
    conversions: 10,
    spendCents: 10000,
    revenueCents: 35000,
    frequency: 1.5,
  });
  assert.equal(recorded.metric.performanceTag, 'winner');
  assert.equal(savedMetrics.length, 1);

  // Campaign with no metrics rejects auto-iterate cleanly
  const emptyMetricService = new AdPerformanceService(
    {
      findOne: async () => baseCampaign,
    } as never,
    {
      find: async () => [],
    } as never,
    {} as never,
    {} as never,
    {
      getOrThrow: () => ({ tokenEncryptionKey: '0'.repeat(64) }),
    } as never,
  );

  await assert.rejects(
    () => emptyMetricService.autoIterateCampaign('org-1', 'camp-1', 'u-1', {}),
    BadRequestException,
  );
});

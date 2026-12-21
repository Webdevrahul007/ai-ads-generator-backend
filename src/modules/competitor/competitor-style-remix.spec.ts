import 'reflect-metadata';
import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import test, { mock } from 'node:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { CompetitorAdEntity } from '../../database/entities/brand-commerce.entities';
import { CompetitorAdStyleFields1734500000000 } from '../../database/migrations/1734500000000-CompetitorAdStyleFields';
import { buildFourVariantSpecs } from '../media-generation/studio-helpers.util';
import {
  buildCompetitorAdBrief,
  buildCompetitorCounterBrief,
  CompetitorService,
} from './competitor.service';

const baseAd: CompetitorAdEntity = {
  id: 'ad-1',
  organizationId: 'org-1',
  competitorId: 'comp-1',
  competitorName: 'RivalGlow',
  platform: 'TikTok',
  formatLabel: 'UGC Video',
  title: 'Morning Routine Glow',
  daysActive: 42,
  hook: 'Stop wasting money on dull vitamin C serums!',
  fullScript:
    'Stop wasting money on dull vitamin C serums. I switched to this formula two weeks ago. My skin looks brighter and feels hydrated all day. Tap Shop Now before it sells out.',
  ctaLabel: 'Get 20% Off',
  pitchAngle: 'Problem-Solution',
  tone: 'Energetic conversational creator',
  visualStyle: 'Handheld daylight selfie, fast jump cuts, bold yellow subtitles',
  pacing: '1.2s cuts with instant hook frame',
  adUrl: 'https://www.tiktok.com/@rivalglow/video/123',
  videoUrl: 'https://cdn.rivalglow.example/ad.mp4',
  thumbnailUrl: 'https://cdn.rivalglow.example/thumb.png',
  aspectRatio: '9:16',
  externalAdId: 'tt-123',
  isSaved: true,
} as CompetitorAdEntity;

test('CompetitorAdStyleFields1734500000000 migration adds and drops all 8 style columns', async () => {
  const executed: string[] = [];
  const runner = {
    query: async (sql: string) => {
      executed.push(sql);
    },
  };
  const migration = new CompetitorAdStyleFields1734500000000();
  await migration.up(runner as any);
  await migration.down(runner as any);

  assert.equal(executed.length, 2);
  for (const col of [
    'full_script',
    'cta_label',
    'pitch_angle',
    'tone',
    'visual_style',
    'pacing',
    'ad_url',
    'video_url',
  ]) {
    assert.match(executed[0], new RegExp(`ADD COLUMN \`${col}\``));
    assert.match(executed[1], new RegExp(`DROP COLUMN \`${col}\``));
  }
});

test('buildCompetitorAdBrief produces same_style blueprint without mentioning competitor name and preserves counter wrapper', () => {
  const same = buildCompetitorAdBrief(baseAd, { strategy: 'same_style' });
  assert.equal(same.strategy, 'same_style');
  assert.equal(same.styleBlueprint.pitchAngle, 'Problem-Solution');
  assert.equal(same.styleBlueprint.tone, 'Energetic conversational creator');
  assert.equal(same.styleBlueprint.ctaLabel, 'Get 20% Off');
  assert.match(same.styleBlueprint.scriptCadence ?? '', /words across 4 beats/);
  assert.equal(same.briefPrompt.includes('RivalGlow'), false);
  assert.match(same.briefPrompt, /Visual style: Handheld daylight selfie/);
  assert.match(same.briefPrompt, /Pacing: 1\.2s cuts/);
  assert.equal(same.counterAngles.length, 4);
  assert.equal(same.counterAngles[0].cta, 'Get 20% Off');

  const counter = buildCompetitorCounterBrief(baseAd);
  assert.match(counter.briefPrompt, /Counter-position "RivalGlow"/);
  assert.equal(counter.counterAngles.length, 4);
});

test('buildFourVariantSpecs same_style mirrors visual style/pacing/CTA while keeping spoken script clean', () => {
  const specs = buildFourVariantSpecs({
    productName: 'Aura Vitamin C Serum',
    productDescription: 'Lightweight brightening serum.',
    basePromptOrScript: 'Promote our daily brightening serum.',
    styleBlueprint: {
      strategy: 'same_style',
      pitchAngle: 'Problem-Solution',
      tone: 'Energetic conversational creator',
      visualStyle: 'Handheld daylight selfie, fast jump cuts',
      pacing: '1.2s cuts',
      ctaLabel: 'Try Risk-Free',
      hookPattern: 'Pattern-interrupt callout (Stop wasting money on dull serums!)',
    },
  });

  assert.equal(specs.length, 4);
  assert.equal(specs[0].title, 'Variant A — Hook Mirror');
  assert.equal(specs[0].ctaLabel, 'Try Risk-Free');
  assert.match(specs[0].prompt, /Visual style: Handheld daylight selfie/);
  assert.match(specs[0].prompt, /Pacing: 1\.2s cuts/);
  assert.match(specs[0].prompt, /Hook cadence reference:/);
  // Spoken script must NOT read competitor raw hook instructions aloud
  assert.equal(specs[0].scriptText.includes('Stop wasting money on dull serums!'), false);
  assert.match(specs[0].scriptText, /Aura Vitamin C Serum/);
});

test('CompetitorService.remixCompetitorAd preserves own product media by default, supports multi-mode same_style generation, and forwards actor/template controls', async () => {
  const calls: Array<Record<string, unknown>> = [];
  let seq = 0;

  const service = new CompetitorService(
    {} as any,
    { findOne: async () => baseAd } as any,
    {
      orchestrateFourVariants: async (
        _orgId: string,
        _userId: string,
        dto: Record<string, unknown>,
      ) => {
        seq += 1;
        calls.push(dto);
        return {
          job: { id: `job-${seq}`, jobType: dto.mode },
          variants: [{ id: `v-${seq}-0` }, { id: `v-${seq}-1` }, { id: `v-${seq}-2` }, { id: `v-${seq}-3` }],
          deduplicated: false,
        };
      },
    } as any,
  );

  // Preview only (launchVariants: false)
  const preview = await service.remixCompetitorAd('org-1', 'ad-1', 'user-1', {
    launchVariants: false,
    tone: 'Luxury minimal',
  });
  assert.equal(preview.strategy, 'same_style');
  assert.equal(preview.styleBlueprint.tone, 'Luxury minimal');
  assert.equal(preview.orchestration, null);
  assert.deepEqual(preview.orchestrations, []);
  assert.equal(calls.length, 0);

  // Default multi-mode remix must NOT send competitor thumbnail as sourceMediaUrl
  const multi = await service.remixCompetitorAd('org-1', 'ad-1', 'user-1', {
    modes: ['image', 'video', 'ugc'],
    productId: 'my-prod-1',
    brandKitId: 'my-bk-1',
    actorId: 'creator-alex',
    actorName: 'Alex',
    templateId: 'split-hook-v2',
    styleNotes: 'Keep lighting warm and clean',
    idempotencyKey: 'comp-clone',
  });

  assert.equal(calls.length, 3);
  assert.equal(multi.orchestrations.length, 3);
  assert.equal(multi.orchestration?.job.id, 'job-1');
  for (const call of calls) {
    assert.equal(call.sourceMediaUrl, undefined);
    assert.equal(call.productId, 'my-prod-1');
    assert.equal(call.actorId, 'creator-alex');
    assert.equal(call.actorName, 'Alex');
    assert.equal(call.templateId, 'split-hook-v2');
    assert.equal((call.styleBlueprint as Record<string, unknown>).strategy, 'same_style');
  }
  assert.deepEqual(
    calls.map((c) => c.idempotencyKey),
    ['comp-clone:image', 'comp-clone:video', 'comp-clone:ugc'],
  );

  // Explicit opt-in passes competitor thumbnailUrl as sourceMediaUrl
  await service.remixCompetitorAd('org-1', 'ad-1', 'user-1', {
    mode: 'render',
    useCompetitorMediaAsSource: true,
  });
  assert.equal(calls[3].sourceMediaUrl, baseAd.thumbnailUrl);
});

test('CompetitorService.updateCompetitorAd updates style metadata, enforces org scope, and blocks SSRF URLs', async (t) => {
  const dnsMock = mock.method(dns, 'lookup', async () => [{ address: '93.184.216.34', family: 4 }]);
  t.after(() => dnsMock.mock.restore());

  const existing = { ...baseAd };
  const service = new CompetitorService(
    {} as any,
    {
      findOne: async ({ where }: { where: { id: string; organizationId: string } }) =>
        where.id === 'ad-1' && where.organizationId === 'org-1' ? existing : null,
      save: async (entity: CompetitorAdEntity) => entity,
    } as any,
    {} as any,
  );

  const updated = await service.updateCompetitorAd('org-1', 'ad-1', 'user-2', {
    tone: 'Founder direct',
    visualStyle: 'Studio clean white backdrop',
    pacing: 'Calm 3s shots',
    ctaLabel: 'Order Now',
    adUrl: 'https://www.facebook.com/ads/library/?id=999',
    videoUrl: 'https://cdn.example.com/ref.mp4',
  });
  assert.equal(updated.tone, 'Founder direct');
  assert.equal(updated.visualStyle, 'Studio clean white backdrop');
  assert.equal(updated.pacing, 'Calm 3s shots');
  assert.equal(updated.ctaLabel, 'Order Now');
  assert.equal(updated.updatedBy, 'user-2');

  await assert.rejects(
    () =>
      service.updateCompetitorAd('org-2', 'ad-1', 'user-2', {
        tone: 'Hijacked',
      }),
    NotFoundException,
  );

  await assert.rejects(
    () =>
      service.updateCompetitorAd('org-1', 'ad-1', 'user-2', {
        videoUrl: 'https://127.0.0.1/internal.mp4',
      }),
    BadRequestException,
  );

  await assert.rejects(
    () =>
      service.createCompetitorAd('org-1', 'user-2', {
        competitorName: 'EvilCo',
        platform: 'Meta',
        formatLabel: 'UGC',
        title: 'Bad URL ad',
        hook: 'Check this out',
        adUrl: 'http://169.254.169.254/latest/meta-data',
      }),
    BadRequestException,
  );
});

import 'reflect-metadata';
import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import test, { mock } from 'node:test';
import {
  BadRequestException,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import type { CompetitorAdEntity } from '../../database/entities/brand-commerce.entities';
import {
  CompetitorAnalyzerService,
  MAX_COMPETITOR_MEDIA_BYTES,
} from './competitor-analyzer.service';

const makeAd = (overrides: Partial<CompetitorAdEntity> = {}): CompetitorAdEntity =>
  ({
    id: 'ad-1',
    organizationId: 'org-1',
    competitorId: 'comp-1',
    competitorName: 'RivalBrand',
    platform: 'TikTok',
    formatLabel: 'UGC Video',
    title: 'Viral Serum Ad',
    hook: 'Original hook text',
    fullScript: null,
    pitchAngle: null,
    tone: null,
    visualStyle: null,
    pacing: null,
    ctaLabel: null,
    thumbnailUrl: 'https://cdn.example.com/thumb.png',
    videoUrl: 'https://cdn.example.com/ad.mp4',
    ...overrides,
  }) as CompetitorAdEntity;

test('CompetitorAnalyzerService enforces tenant isolation and requires media URL', async () => {
  const service = new CompetitorAnalyzerService(
    {
      findOne: async ({ where }: { where: { id: string; organizationId: string } }) =>
        where.organizationId === 'org-1' && where.id === 'ad-no-media'
          ? makeAd({ id: 'ad-no-media', videoUrl: null, thumbnailUrl: null })
          : null,
      save: async (ad: CompetitorAdEntity) => ad,
    } as never,
    {} as never,
  );

  await assert.rejects(
    () => service.analyzeCompetitorAd('org-2', 'ad-no-media', 'u-1', {}),
    NotFoundException,
  );

  await assert.rejects(
    () => service.analyzeCompetitorAd('org-1', 'ad-no-media', 'u-1', {}),
    BadRequestException,
  );
});

test('CompetitorAnalyzerService rejects SSRF private targets, unsupported MIME, and oversized files', async () => {
  const service = new CompetitorAnalyzerService(
    {
      findOne: async () => makeAd(),
      save: async (ad: CompetitorAdEntity) => ad,
    } as never,
    {} as never,
  );

  await assert.rejects(
    () =>
      service.analyzeCompetitorAd('org-1', 'ad-1', 'u-1', {
        mediaUrl: 'https://169.254.169.254/latest/meta-data',
      }),
    BadRequestException,
  );

  const lookupMock = mock.method(dns, 'lookup', async () => [
    { address: '93.184.216.34', family: 4 },
  ]);
  const fetchMock = mock.method(globalThis, 'fetch', async () => {
    return new Response('<html>not media</html>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    });
  });

  try {
    await assert.rejects(
      () => service.analyzeCompetitorAd('org-1', 'ad-1', 'u-1', {}),
      BadRequestException,
    );

    fetchMock.mock.mockImplementation(async () => {
      return new Response(new Uint8Array(10), {
        status: 200,
        headers: {
          'content-type': 'video/mp4',
          'content-length': String(MAX_COMPETITOR_MEDIA_BYTES + 1024),
        },
      });
    });

    await assert.rejects(
      () => service.analyzeCompetitorAd('org-1', 'ad-1', 'u-1', {}),
      PayloadTooLargeException,
    );
  } finally {
    fetchMock.mock.restore();
    lookupMock.mock.restore();
  }
});

test('CompetitorAnalyzerService extracts multimodal blueprint and persists fields onto competitor ad', async () => {
  const savedAds: CompetitorAdEntity[] = [];
  const ad = makeAd();

  const service = new CompetitorAnalyzerService(
    {
      findOne: async () => ad,
      save: async (updated: CompetitorAdEntity) => {
        savedAds.push({ ...updated } as CompetitorAdEntity);
        return updated;
      },
    } as never,
    {
      analyzeCompetitorMedia: async (input: {
        mediaType: string;
        mimeType: string;
        base64Data: string;
      }) => {
        assert.equal(input.mediaType, 'video');
        assert.equal(input.mimeType, 'video/mp4');
        assert.ok(input.base64Data.length > 0);
        return {
          hookText: 'New extracted hook',
          fullScript: 'Extracted full script...',
          pitchAngle: 'Before/After Transformation',
          tone: 'Authentic conversational',
          visualStyle: 'Close-up daylight UGC',
          pacing: '1.3s cuts',
          ctaLabel: 'Try Risk-Free',
          sceneBreakdown: [
            {
              startSec: 0,
              endSec: 3,
              visual: 'Close-up product pour',
              audioOrText: 'Stop using harsh cleansers',
              beatType: 'hook',
            },
          ],
          strengths: ['Instant visual contrast'],
          recommendations: ['Keep captions centered above CTA'],
          modelUsed: 'gemini-helium',
        };
      },
    } as never,
  );

  const lookupMock = mock.method(dns, 'lookup', async () => [
    { address: '93.184.216.34', family: 4 },
  ]);
  const fetchMock = mock.method(globalThis, 'fetch', async () => {
    return new Response(new Uint8Array([0, 1, 2, 3, 4]), {
      status: 200,
      headers: {
        'content-type': 'video/mp4',
        'content-length': '5',
      },
    });
  });

  try {
    // By default existing hook is preserved while empty style fields are filled
    const res1 = await service.analyzeCompetitorAd('org-1', 'ad-1', 'u-1', {
      applyToAd: true,
      overwriteHook: false,
    });
    assert.equal(res1.appliedToAd, true);
    assert.equal(res1.competitorAd.fullScript, 'Extracted full script...');
    assert.equal(res1.competitorAd.pitchAngle, 'Before/After Transformation');
    assert.equal(res1.competitorAd.tone, 'Authentic conversational');
    assert.equal(res1.competitorAd.hook, 'Original hook text');
    assert.equal(savedAds.length, 1);

    // With overwriteHook: true, hook gets replaced too
    const res2 = await service.analyzeCompetitorAd('org-1', 'ad-1', 'u-1', {
      applyToAd: true,
      overwriteHook: true,
    });
    assert.equal(res2.competitorAd.hook, 'New extracted hook');
    assert.equal(savedAds.length, 2);
  } finally {
    fetchMock.mock.restore();
    lookupMock.mock.restore();
  }
});

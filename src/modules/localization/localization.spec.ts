import 'reflect-metadata';
import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import test, { mock } from 'node:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { LocalizationJobEntity } from '../../database/entities/localization.entities';
import { LocalizationService } from './localization.service';

function makeService(overrides: {
  enabledProviders?: Array<{ provider: { id: string; slug: string }; settings: Record<string, unknown> }>;
  apiKey?: string;
  heygenTranslateImpl?: () => Promise<Record<string, unknown>>;
  heygenPollImpl?: () => Promise<Record<string, unknown>>;
  jobsStore?: LocalizationJobEntity[];
}) {
  const store = overrides.jobsStore ?? [];
  const ugcCreated: Array<Record<string, unknown>> = [];
  const enqueued: Array<Record<string, unknown>> = [];

  const service = new LocalizationService(
    {
      create: (data: Partial<LocalizationJobEntity>) => ({
        id: `loc-${store.length + 1}`,
        ...data,
      }),
      save: async (data: LocalizationJobEntity) => {
        const idx = store.findIndex((j) => j.id === data.id);
        if (idx >= 0) {
          store[idx] = { ...data } as LocalizationJobEntity;
        } else {
          store.push({ ...data } as LocalizationJobEntity);
        }
        return data;
      },
      findOne: async ({ where }: { where: { id: string; organizationId: string } }) =>
        store.find((j) => j.id === where.id && j.organizationId === where.organizationId) ?? null,
      find: async ({ where }: { where: { organizationId: string } }) =>
        store.filter((j) => j.organizationId === where.organizationId),
      softRemove: async (entity: LocalizationJobEntity) => {
        const idx = store.findIndex((j) => j.id === entity.id);
        if (idx >= 0) store.splice(idx, 1);
      },
    } as never,
    {
      findOne: async () => null,
    } as never,
    {
      findOne: async () => null,
    } as never,
    {
      create: (data: Record<string, unknown>) => ({ id: 'ugc-1', ...data }),
      save: async (data: Record<string, unknown>) => {
        ugcCreated.push(data);
        return data;
      },
      findOne: async () => null,
    } as never,
    {
      assertWorkspaceForeignKeys: async () => undefined,
      resolveWorkspaceProduct: async () => null,
      reserveAndCreateJob: async () => ({
        job: { id: 'gen-1', idempotencyKey: 'loc-key' },
        deduplicated: false,
        resolvedProviderSlug: 'heygen',
      }),
    } as never,
    {
      localizeAdCopyBatch: async (input: {
        targets: Array<{ locale: string; language: string; currency?: string }>;
      }) => ({
        modelUsed: 'gemini-helium',
        translations: input.targets.map((t) => ({
          targetLocale: t.locale,
          targetLanguage: t.language,
          targetCurrency: t.currency ?? null,
          localizedScript: `[${t.locale}] Localized script`,
          localizedHook: `[${t.locale}] Localized hook`,
          localizedCta: `[${t.locale}] CTA`,
          localizedPriceDisplay: t.currency === 'INR' ? '₹2,499' : '€29',
        })),
      }),
    } as never,
    {
      getEnabledProviders: async () => overrides.enabledProviders ?? [],
      resolveExecutionContext: async (entry: {
        provider: { id: string; slug: string };
        settings: Record<string, unknown>;
      }) => ({
        provider: entry.provider,
        apiKey: overrides.apiKey ?? '',
        settings: entry.settings,
        timeoutMs: 10000,
      }),
    } as never,
    {
      translateVideoWithLipSync:
        overrides.heygenTranslateImpl ??
        (async () => ({
          externalJobId: 'hg-trans-1',
          status: 'processing',
          rawMetadata: { data: { video_translate_id: 'hg-trans-1' } },
        })),
      pollVideoTranslateStatus:
        overrides.heygenPollImpl ??
        (async () => ({
          externalJobId: 'hg-trans-1',
          status: 'completed',
          dubbedVideoUrl: 'https://cdn.heygen.example/dubbed-es.mp4',
          rawMetadata: { data: { status: 'success' } },
        })),
    } as never,
    {
      enqueue: async (_queue: string, _name: string, payload: Record<string, unknown>) => {
        enqueued.push(payload);
      },
    } as never,
  );

  return { service, store, ugcCreated, enqueued };
}

test('LocalizationService rejects SSRF sourceVideoUrl and missing actor info for UGC', async () => {
  const { service } = makeService({});

  await assert.rejects(
    () =>
      service.localizeBatch('org-1', 'u-1', {
        sourceScript: 'Try our serum today!',
        sourceVideoUrl: 'https://127.0.0.1/secret.mp4',
        targets: [{ locale: 'es-ES', language: 'Spanish' }],
      }),
    BadRequestException,
  );

  await assert.rejects(
    () =>
      service.localizeBatch('org-1', 'u-1', {
        sourceScript: 'Try our serum today!',
        generateLocalizedUgc: true,
        targets: [{ locale: 'es-ES', language: 'Spanish' }],
      }),
    BadRequestException,
  );
});

test('LocalizationService persists batch transcreations gracefully when HeyGen is unavailable', async () => {
  const lookupMock = mock.method(dns, 'lookup', async () => [
    { address: '93.184.216.34', family: 4 },
  ]);

  try {
    const { service } = makeService({ enabledProviders: [] });
    const res = await service.localizeBatch('org-1', 'u-1', {
      sourceScript: 'This serum changed my routine in 7 days.',
      sourceVideoUrl: 'https://cdn.example.com/source.mp4',
      enableLipSync: true,
      targets: [
        { locale: 'hi-IN', language: 'Hindi', currency: 'INR' },
        { locale: 'es-ES', language: 'Spanish', currency: 'EUR' },
      ],
    });

    assert.equal(res.totalTargets, 2);
    assert.equal(res.jobs[0].status, 'completed');
    assert.equal(res.jobs[0].dubbingProviderSlug, 'script_only');
    assert.equal(res.jobs[0].lipSyncEnabled, false);
    assert.match(res.jobs[0].errorMessage || '', /HeyGen/);
    assert.equal(res.jobs[0].localizedPriceDisplay, '₹2,499');
  } finally {
    lookupMock.mock.restore();
  }
});

test('LocalizationService submits HeyGen lip-sync dubbing, refreshes status, and isolates tenants', async () => {
  const lookupMock = mock.method(dns, 'lookup', async () => [
    { address: '93.184.216.34', family: 4 },
  ]);

  try {
    const { service, enqueued } = makeService({
      enabledProviders: [{ provider: { id: 'p-1', slug: 'heygen' }, settings: {} }],
      apiKey: 'test-heygen-key',
    });

    const batch = await service.localizeBatch('org-1', 'u-1', {
      sourceScript: 'Transform your mornings with one scoop.',
      sourceVideoUrl: 'https://cdn.example.com/source.mp4',
      enableLipSync: true,
      generateLocalizedUgc: true,
      actorId: 'avatar-1',
      actorName: 'Sofia',
      idempotencyKey: 'batch-key',
      targets: [{ locale: 'es-ES', language: 'Spanish', currency: 'EUR' }],
    });

    const job = batch.jobs[0];
    assert.equal(job.dubbingProviderSlug, 'heygen');
    assert.equal(job.lipSyncEnabled, true);
    assert.equal(job.externalProviderJobId, 'hg-trans-1');
    assert.equal(job.status, 'processing');
    assert.equal(job.generationJobId, 'gen-1');
    assert.equal(enqueued.length, 1);

    // Tenant isolation
    await assert.rejects(() => service.getJob('org-other', job.id), NotFoundException);

    // Refresh polls HeyGen and completes dubbedVideoUrl
    const refreshed = await service.refreshJobStatus('org-1', job.id, 'u-1');
    assert.equal(refreshed.status, 'completed');
    assert.equal(refreshed.dubbedVideoUrl, 'https://cdn.heygen.example/dubbed-es.mp4');
  } finally {
    lookupMock.mock.restore();
  }
});

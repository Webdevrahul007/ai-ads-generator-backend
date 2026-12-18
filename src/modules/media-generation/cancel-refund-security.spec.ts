import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { UnrecoverableError } from 'bullmq';
import assert from 'node:assert/strict';
import test from 'node:test';
import { UsageLogEntity } from '../../database/entities/billing.entities';
import { BrandKitEntity, ProductEntity } from '../../database/entities/brand-commerce.entities';
import { OrganizationEntity, ProjectEntity } from '../../database/entities/identity.entities';
import {
  AssetEntity,
  GeneratedImageEntity,
  GeneratedVideoEntity,
  GenerationJobEntity,
  GenerationVariantEntity,
  RenderEntity,
  UgcJobEntity,
} from '../../database/entities/media-generation.entities';
import {
  FeatureFlagEntity,
  QueueJobRecordEntity,
} from '../../database/entities/platform-admin.entities';
import {
  GenerationWorkersProcessor,
  JOB_CANCELLED_ERROR_MESSAGE,
} from '../queues/processors/generation-workers.processor';
import { QueueManagerService } from '../queues/queue-manager.service';
import { QUEUE_NAMES } from '../queues/queue.constants';
import { GenerationQuotaService } from './generation-quota.service';
import { MediaGenerationService } from './media-generation.service';

class SimpleRepo<T extends Record<string, any>> {
  private seq = 1;
  constructor(readonly rows: T[] = []) {}

  create(partial: Partial<T>): T {
    const now = new Date();
    return {
      id:
        (partial.id as string | undefined) ||
        `00000000-0000-4000-9000-${String(this.seq++).padStart(12, '0')}`,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      ...partial,
    } as unknown as T;
  }

  async save(entity: T): Promise<T> {
    if (!entity.id) Object.assign(entity, this.create(entity));
    const idx = this.rows.findIndex((r) => r.id === entity.id);
    if (idx >= 0) this.rows[idx] = entity;
    else this.rows.push(entity);
    return entity;
  }

  async find(opts?: { where?: Record<string, any>; order?: Record<string, string> }): Promise<T[]> {
    let out = this.rows.filter((row) => {
      if (row.deletedAt) return false;
      if (!opts?.where) return true;
      return Object.entries(opts.where).every(([k, v]) => row[k] === v);
    });
    if (opts?.order) {
      const [k, dir] = Object.entries(opts.order)[0];
      out = [...out].sort((a, b) => (dir === 'ASC' ? (a[k] > b[k] ? 1 : -1) : a[k] < b[k] ? 1 : -1));
    }
    return out;
  }

  async findOne(opts: { where: Record<string, any>; order?: Record<string, string> }): Promise<T | null> {
    const list = await this.find(opts);
    return list[0] ?? null;
  }

  async update(where: Record<string, any>, partial: Partial<T>): Promise<void> {
    for (const row of this.rows) {
      if (Object.entries(where).every(([k, v]) => row[k] === v)) {
        Object.assign(row, partial);
      }
    }
  }

  createQueryBuilder() {
    const filters: Array<(r: T) => boolean> = [];
    const qb = {
      setLock: () => qb,
      select: () => qb,
      where: (clause: string, params: Record<string, any> = {}) => qb.andWhere(clause, params),
      andWhere: (clause: string, params: Record<string, any> = {}) => {
        if (clause.includes('IS NULL')) {
          const col = clause.split(/\s+/)[0].split('.').pop()!;
          const camel = col.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
          filters.push((r) => r[camel] == null);
        } else {
          const m = clause.match(/([a-zA-Z0-9_]+)\s*=\s*:([a-zA-Z0-9_]+)/);
          if (m) {
            const camel = m[1].replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
            filters.push((r) => r[camel] === params[m[2]]);
          }
        }
        return qb;
      },
      getOne: async () =>
        this.rows.find((r) => !r.deletedAt && filters.every((fn) => fn(r))) ?? null,
      getRawOne: async () => ({ totalCents: 0 }),
    };
    return qb;
  }
}

function buildTestHarness() {
  const orgRepo = new SimpleRepo<OrganizationEntity>();
  const jobRepo = new SimpleRepo<GenerationJobEntity>();
  const variantRepo = new SimpleRepo<GenerationVariantEntity>();
  const imageRepo = new SimpleRepo<GeneratedImageEntity>();
  const videoRepo = new SimpleRepo<GeneratedVideoEntity>();
  const renderRepo = new SimpleRepo<RenderEntity>();
  const ugcRepo = new SimpleRepo<UgcJobEntity>();
  const assetRepo = new SimpleRepo<AssetEntity>();
  const usageRepo = new SimpleRepo<UsageLogEntity>();
  const flagRepo = new SimpleRepo<FeatureFlagEntity>();
  const queueRecordRepo = new SimpleRepo<QueueJobRecordEntity>();
  const brandKitRepo = new SimpleRepo<BrandKitEntity>();
  const productRepo = new SimpleRepo<ProductEntity>();
  const projectRepo = new SimpleRepo<ProjectEntity>();

  const repoMap = new Map<unknown, SimpleRepo<any>>([
    [OrganizationEntity, orgRepo],
    [ProjectEntity, projectRepo],
    [GenerationJobEntity, jobRepo],
    [GenerationVariantEntity, variantRepo],
    [GeneratedImageEntity, imageRepo],
    [GeneratedVideoEntity, videoRepo],
    [RenderEntity, renderRepo],
    [UgcJobEntity, ugcRepo],
    [AssetEntity, assetRepo],
    [UsageLogEntity, usageRepo],
    [FeatureFlagEntity, flagRepo],
    [QueueJobRecordEntity, queueRecordRepo],
    [BrandKitEntity, brandKitRepo],
    [ProductEntity, productRepo],
  ]);

  const dataSource = {
    transaction: async <R>(cb: (m: { getRepository: (e: unknown) => any }) => Promise<R>): Promise<R> =>
      cb({ getRepository: (entity: unknown) => repoMap.get(entity) }),
  };

  const redisStore = new Map<string, string>();
  const removedBullJobs: string[] = [];

  const mockRedisService = {
    client: {
      status: 'ready',
      get: async (k: string) => redisStore.get(k) ?? null,
      set: async (k: string, v: string, ...args: any[]) => {
        if (args.includes('NX') && redisStore.has(k)) return null;
        redisStore.set(k, v);
        return 'OK';
      },
      del: async (k: string) => (redisStore.delete(k) ? 1 : 0),
    },
    claimIdempotencyKey: async (key: string, payload: string) => {
      const k = `idemp:${key}`;
      if (redisStore.has(k)) return false;
      redisStore.set(k, payload);
      return true;
    },
  };

  const logger = {
    setContext: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
    debug: () => undefined,
  };

  const realtimeEvents: Array<Record<string, unknown>> = [];
  const realtimeBus = {
    publish: async (ev: Record<string, unknown>) => {
      realtimeEvents.push(ev);
    },
  };

  const configService = {
    getOrThrow: (k: string) => {
      if (k === 'redis') {
        return { host: '127.0.0.1', port: 6379, password: '', db: 0, tls: false, keyPrefix: 'test:' };
      }
      return {};
    },
  };

  const queueManager = new QueueManagerService(
    configService as any,
    mockRedisService as any,
    realtimeBus as any,
    queueRecordRepo as any,
    jobRepo as any,
    logger as any,
  );

  // Stub internal BullMQ queue instances so no real Redis TCP connection is needed
  const addedBullJobs: Array<{ queueName: string; jobId: string }> = [];
  const fakeQueue = (queueName: string) => ({
    add: async (_name: string, _payload: unknown, opts: { jobId?: string }) => {
      const jobId = opts.jobId || `bull-${addedBullJobs.length + 1}`;
      addedBullJobs.push({ queueName, jobId });
      return { id: jobId };
    },
    getJob: async (bullJobId: string) => ({
      id: bullJobId,
      remove: async () => {
        removedBullJobs.push(bullJobId);
      },
    }),
    close: async () => undefined,
  });

  (queueManager as any).isRedisReady = () => true;
  for (const [qName, origQueue] of (queueManager as any).queues.entries()) {
    void origQueue?.close?.().catch(() => undefined);
    (queueManager as any).queues.set(qName, fakeQueue(qName));
  }

  const providerRegistry = {
    getEnabledProviders: async (cap: string) => [
      {
        provider: {
          slug: cap === 'render' ? 'shotstack' : cap === 'ugc' ? 'heygen' : 'fal_ai',
        },
      },
    ],
  };

  const quotaService = new GenerationQuotaService(
    dataSource as any,
    flagRepo as any,
    providerRegistry as any,
    queueManager,
  );

  const mediaService = new MediaGenerationService(
    jobRepo as any,
    variantRepo as any,
    renderRepo as any,
    ugcRepo as any,
    assetRepo as any,
    brandKitRepo as any,
    productRepo as any,
    quotaService,
    queueManager,
    realtimeBus as any,
    {
      getStorageSummary: () => ({ provider: 'r2' }),
      uploadBuffer: async () => ({
        bucket: 'test',
        objectKey: 'gen/test.png',
        publicUrl: 'https://cdn.example.com/gen/test.png',
        mimeType: 'image/png',
        byteSize: 16,
        sha256: 'abc',
      }),
    } as any,
  );

  return {
    orgRepo,
    jobRepo,
    variantRepo,
    imageRepo,
    videoRepo,
    renderRepo,
    ugcRepo,
    assetRepo,
    usageRepo,
    queueRecordRepo,
    queueManager,
    quotaService,
    mediaService,
    realtimeEvents,
    redisStore,
    removedBullJobs,
    addedBullJobs,
    logger,
  };
}

test('Issue #3: cancelGenerationJob removes queued BullMQ jobs, refunds credits once, and blocks double cancel', async () => {
  const h = buildTestHarness();
  try {
    const org = await h.orgRepo.save(
      h.orgRepo.create({
        id: 'org-1',
        name: 'Org 1',
        slug: 'org-1',
        creditBalance: 50,
        paygEnabled: false,
        paygSpendingCapCents: 0,
      }),
    );

  const orch = await h.mediaService.orchestrateFourVariants('org-1', 'user-1', {
    mode: 'render',
    briefPrompt: 'Spring Serum 4 Variants',
    aspectRatio: '9:16',
  });

  assert.equal(h.addedBullJobs.length, 4);
  const orgAfterReserve = await h.orgRepo.findOne({ where: { id: org.id } });
  assert.ok(orgAfterReserve!.creditBalance < 50);

  const cancelled = await h.mediaService.cancelGenerationJob('org-1', orch.job.id, 'user-1');
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.creditsCharged, 0);

  const orgAfterCancel = await h.orgRepo.findOne({ where: { id: org.id } });
  assert.equal(orgAfterCancel!.creditBalance, 50);
  assert.equal(h.removedBullJobs.length, 4);
  assert.equal(h.redisStore.get(`cancel:gen:${orch.job.id}`), '1');

  const records = await h.queueRecordRepo.find({ where: { generationJobId: orch.job.id } });
  assert.equal(records.length, 4);
  assert.ok(records.every((r) => r.status === 'failed' && r.failedReason === 'Cancelled by user'));

  const variants = await h.variantRepo.find({ where: { generationJobId: orch.job.id } });
  assert.ok(variants.every((v) => v.status === 'failed'));

  await assert.rejects(
    () => h.mediaService.cancelGenerationJob('org-1', orch.job.id, 'user-1'),
    BadRequestException,
  );
  const orgAfterSecondCancel = await h.orgRepo.findOne({ where: { id: org.id } });
  assert.equal(orgAfterSecondCancel!.creditBalance, 50);

  // Also ensure enqueue refuses any subsequent dispatch referencing the cancelled job
  await assert.rejects(
    () =>
      h.queueManager.enqueue(
        QUEUE_NAMES.IMAGE_GENERATION,
        'late-dispatch',
        { generationJobId: orch.job.id },
        { organizationId: 'org-1', generationJobId: orch.job.id },
      ),
    BadRequestException,
  );
  } finally {
    (h.queueManager as any).bullConnection?.disconnect(false);
  }
});

test('Issue #3: worker aborts immediately before provider call when job is cancelled or refunded', async () => {
  const h = buildTestHarness();
  try {
    await h.orgRepo.save(
      h.orgRepo.create({
        id: 'org-1',
        name: 'Org 1',
        slug: 'org-1',
        creditBalance: 20,
        paygEnabled: false,
        paygSpendingCapCents: 0,
      }),
    );

  // Case A: explicitly cancelled job; Case B: refunded job (creditsReserved > 0, creditsCharged === 0)
  const cancelledJob = await h.jobRepo.save(
    h.jobRepo.create({
      id: 'job-cancelled',
      organizationId: 'org-1',
      userId: 'user-1',
      jobType: 'image',
      status: 'cancelled',
      providerSlug: 'flux',
      idempotencyKey: 'k-1',
      creditsReserved: 4,
      creditsCharged: 0,
    }),
  );
  const refundedRaceJob = await h.jobRepo.save(
    h.jobRepo.create({
      id: 'job-refunded',
      organizationId: 'org-1',
      userId: 'user-1',
      jobType: 'image',
      status: 'queued',
      providerSlug: 'flux',
      idempotencyKey: 'k-2',
      creditsReserved: 4,
      creditsCharged: 0,
    }),
  );

  let providerCalls = 0;
  const mockRouter = {
    executeWithFailover: async (_cap: string, _opts: unknown, fn: any) => {
      providerCalls += 1;
      return {
        providerUsed: 'flux',
        fallbackUsed: false,
        data: await fn(
          {
            slug: 'flux',
            generateImage: async () => ({
              modelUsed: 'flux-1',
              images: [{ url: 'https://cdn.example.com/free.png', mimeType: 'image/png', width: 1024, height: 1024 }],
            }),
          },
          { timeoutMs: 5000 },
        ),
      };
    },
  };

  const processor = new GenerationWorkersProcessor(
    mockRouter as any,
    h.queueManager,
    { getStorageSummary: () => ({ provider: 'r2' }) } as any,
    { publish: async () => undefined } as any,
    h.assetRepo as any,
    h.variantRepo as any,
    h.imageRepo as any,
    h.videoRepo as any,
    h.renderRepo as any,
    h.ugcRepo as any,
    h.logger as any,
  );

  for (const jobRow of [cancelledJob, refundedRaceJob]) {
    await assert.rejects(
      () =>
        processor.processImageJob({
          data: {
            organizationId: 'org-1',
            userId: 'user-1',
            generationJobId: jobRow.id,
            idempotencyKey: jobRow.idempotencyKey,
            preferredProviderSlug: 'flux',
            prompt: 'luxury bottle',
            mode: 'text_to_image',
            aspectRatio: '1:1',
            width: 1024,
            height: 1024,
            count: 1,
          },
        } as any),
      (err: unknown) =>
        err instanceof UnrecoverableError && err.message === JOB_CANCELLED_ERROR_MESSAGE,
    );
  }

  assert.equal(providerCalls, 0);
  assert.equal(h.imageRepo.rows.length, 0);
  const reloaded = await h.jobRepo.findOne({ where: { id: cancelledJob.id } });
  assert.equal(reloaded?.status, 'cancelled');
  } finally {
    (h.queueManager as any).bullConnection?.disconnect(false);
  }
});

test('Issue #3: worker aborts mid-execution when job is cancelled while provider/polling runs, saving zero artifacts', async () => {
  const h = buildTestHarness();
  try {
    // 40 starting credits minus 2 (image job) minus 10 (video job) = 28 remaining
    await h.orgRepo.save(
      h.orgRepo.create({
        id: 'org-1',
        name: 'Org 1',
        slug: 'org-1',
        creditBalance: 28,
        paygEnabled: false,
        paygSpendingCapCents: 0,
      }),
    );

  const imgJob = await h.jobRepo.save(
    h.jobRepo.create({
      id: 'job-mid-image',
      organizationId: 'org-1',
      userId: 'user-1',
      jobType: 'image',
      status: 'queued',
      providerSlug: 'flux',
      idempotencyKey: 'mid-img-1',
      creditsReserved: 2,
      creditsCharged: 2,
    }),
  );

  const videoJob = await h.jobRepo.save(
    h.jobRepo.create({
      id: 'job-mid-video',
      organizationId: 'org-1',
      userId: 'user-1',
      jobType: 'video',
      status: 'queued',
      providerSlug: 'fal_ai',
      idempotencyKey: 'mid-vid-1',
      creditsReserved: 10,
      creditsCharged: 10,
    }),
  );
  const videoRow = await h.videoRepo.save(
    h.videoRepo.create({
      id: 'vid-entity-1',
      organizationId: 'org-1',
      generationJobId: videoJob.id,
      providerSlug: 'fal_ai',
      modelName: 'kling',
      prompt: 'test',
      durationSec: 6,
      resolution: '1080p',
      aspectRatio: '9:16',
      status: 'queued',
    }),
  );

  let videoPolls = 0;
  const mockRouter = {
    executeWithFailover: async (cap: string, _opts: unknown, fn: any) => {
      const adapter =
        cap === 'image'
          ? {
              slug: 'flux',
              generateImage: async () => {
                // Simulate concurrent user cancel while provider HTTP call is in flight
                await h.mediaService.cancelGenerationJob('org-1', imgJob.id, 'user-1');
                return {
                  modelUsed: 'flux-1',
                  images: [
                    {
                      base64: Buffer.from('fake-png-bytes').toString('base64'),
                      mimeType: 'image/png',
                      width: 1024,
                      height: 1024,
                    },
                  ],
                };
              },
            }
          : {
              slug: 'fal_ai',
              generateVideo: async () => ({
                externalTaskId: 'ext-vid-1',
                status: 'processing',
                modelUsed: 'kling',
              }),
              pollVideoStatus: async () => {
                videoPolls += 1;
                // User cancels during polling loop
                await h.mediaService.cancelGenerationJob('org-1', videoJob.id, 'user-1');
                return {
                  externalTaskId: 'ext-vid-1',
                  status: 'completed',
                  videoUrl: 'https://cdn.example.com/free-video.mp4',
                  modelUsed: 'kling',
                };
              },
            };

      return {
        providerUsed: adapter.slug,
        fallbackUsed: false,
        data: await fn(adapter, { timeoutMs: 15_000 }),
      };
    },
  };

  let uploadAttempts = 0;
  const processor = new GenerationWorkersProcessor(
    mockRouter as any,
    h.queueManager,
    {
      getStorageSummary: () => ({ provider: 'r2' }),
      uploadBuffer: async () => {
        uploadAttempts += 1;
        return {
          bucket: 'test',
          objectKey: 'should-not-exist.png',
          publicUrl: 'https://cdn.example.com/should-not-exist.png',
          mimeType: 'image/png',
          byteSize: 10,
          sha256: 'deadbeef',
        };
      },
    } as any,
    { publish: async () => undefined } as any,
    h.assetRepo as any,
    h.variantRepo as any,
    h.imageRepo as any,
    h.videoRepo as any,
    h.renderRepo as any,
    h.ugcRepo as any,
    h.logger as any,
  );

  // Mid-execution cancel on image job must abort before storage upload or DB image insert
  await assert.rejects(
    () =>
      processor.processImageJob({
        data: {
          organizationId: 'org-1',
          userId: 'user-1',
          generationJobId: imgJob.id,
          idempotencyKey: 'mid-img-1',
          preferredProviderSlug: 'flux',
          prompt: 'serum bottle',
          mode: 'text_to_image',
          aspectRatio: '1:1',
          width: 1024,
          height: 1024,
          count: 1,
        },
      } as any),
    (err: unknown) =>
      err instanceof UnrecoverableError && err.message === JOB_CANCELLED_ERROR_MESSAGE,
  );

  assert.equal(uploadAttempts, 0);
  assert.equal(h.imageRepo.rows.length, 0);
  assert.equal((await h.jobRepo.findOne({ where: { id: imgJob.id } }))?.status, 'cancelled');

  // Mid-poll cancel on video job must abort without saving videoUrl and preserve cancelled status
  await assert.rejects(
    () =>
      processor.processVideoJob({
        data: {
          organizationId: 'org-1',
          userId: 'user-1',
          generationJobId: videoJob.id,
          generatedVideoId: videoRow.id,
          idempotencyKey: 'mid-vid-1',
          preferredProviderSlug: 'fal_ai',
          prompt: 'video drop',
          durationSec: 6,
          resolution: '1080p',
          aspectRatio: '9:16',
          withAudio: true,
        },
      } as any),
    (err: unknown) =>
      err instanceof UnrecoverableError && err.message === JOB_CANCELLED_ERROR_MESSAGE,
  );

  assert.equal(videoPolls, 1);
  const reloadedVideo = await h.videoRepo.findOne({ where: { id: videoRow.id } });
  assert.equal(reloadedVideo?.videoUrl ?? null, null);
  assert.equal(reloadedVideo?.status, 'failed');
  assert.equal((await h.jobRepo.findOne({ where: { id: videoJob.id } }))?.status, 'cancelled');

  // Credits were refunded cleanly for both jobs (28 + 2 + 10 = 40)
  assert.equal((await h.orgRepo.findOne({ where: { id: 'org-1' } }))?.creditBalance, 40);
  } finally {
    (h.queueManager as any).bullConnection?.disconnect(false);
  }
});

test('Issue #3: rejects cancelling partially_completed jobs or jobs with completed outputs', async () => {
  const h = buildTestHarness();
  try {
    await h.orgRepo.save(
      h.orgRepo.create({
        id: 'org-1',
        name: 'Org 1',
        slug: 'org-1',
        creditBalance: 20,
        paygEnabled: false,
        paygSpendingCapCents: 0,
      }),
    );

    const partialJob = await h.jobRepo.save(
      h.jobRepo.create({
        id: 'job-partial',
        organizationId: 'org-1',
        userId: 'user-1',
        jobType: 'image',
        status: 'partially_completed',
        providerSlug: 'flux',
        idempotencyKey: 'partial-1',
        creditsReserved: 8,
        creditsCharged: 8,
      }),
    );

    await assert.rejects(
      () => h.mediaService.cancelGenerationJob('org-1', partialJob.id, 'user-1'),
      BadRequestException,
    );
    assert.equal((await h.orgRepo.findOne({ where: { id: 'org-1' } }))?.creditBalance, 20);

    const jobWithDoneVariant = await h.jobRepo.save(
      h.jobRepo.create({
        id: 'job-done-variant',
        organizationId: 'org-1',
        userId: 'user-1',
        jobType: 'image',
        status: 'processing',
        providerSlug: 'flux',
        idempotencyKey: 'done-var-1',
        creditsReserved: 8,
        creditsCharged: 8,
      }),
    );
    await h.variantRepo.save(
      h.variantRepo.create({
        generationJobId: jobWithDoneVariant.id,
        organizationId: 'org-1',
        variantIndex: 0,
        title: 'Variant 1',
        status: 'completed',
        providerSlug: 'flux',
      }),
    );

    await assert.rejects(
      () => h.mediaService.cancelGenerationJob('org-1', jobWithDoneVariant.id, 'user-1'),
      BadRequestException,
    );
    assert.equal((await h.orgRepo.findOne({ where: { id: 'org-1' } }))?.creditBalance, 20);
  } finally {
    (h.queueManager as any).bullConnection?.disconnect(false);
  }
});

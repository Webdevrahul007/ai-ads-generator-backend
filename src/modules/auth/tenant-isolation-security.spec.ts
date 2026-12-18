import 'reflect-metadata';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import assert from 'node:assert/strict';
import test from 'node:test';
import { UsageLogEntity } from '../../database/entities/billing.entities';
import { BrandKitEntity, ProductEntity } from '../../database/entities/brand-commerce.entities';
import {
  OrganizationEntity,
  OrganizationMemberEntity,
  ProjectEntity,
  UserEntity,
} from '../../database/entities/identity.entities';
import {
  AssetEntity,
  GeneratedImageEntity,
  GeneratedVideoEntity,
  GenerationJobEntity,
  GenerationVariantEntity,
  LibraryItemEntity,
  PublicShareEntity,
  RenderEntity,
  UgcJobEntity,
} from '../../database/entities/media-generation.entities';
import {
  FeatureFlagEntity,
  QueueJobRecordEntity,
} from '../../database/entities/platform-admin.entities';
import {
  AdCampaignEntity,
  SocialAccountEntity,
} from '../../database/entities/social-ads.entities';
import { GenerationQuotaService } from '../media-generation/generation-quota.service';
import { LibrarySharesService } from '../media-generation/library-shares.service';
import { MediaGenerationService } from '../media-generation/media-generation.service';
import { GenerationWorkersProcessor } from '../queues/processors/generation-workers.processor';
import { QueueManagerService } from '../queues/queue-manager.service';
import { QUEUE_NAMES } from '../queues/queue.constants';
import { SocialPublishingService } from '../social-publishing/social-publishing.service';
import { UgcGenerationService } from '../ugc-generation/ugc-generation.service';
import { WorkspacesService } from '../workspaces/workspaces.service';

class TenantTestRepo<T extends Record<string, any>> {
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

  async findOne(opts: { where: Record<string, any>; relations?: Record<string, boolean> }): Promise<T | null> {
    const list = await this.find({ where: opts.where });
    return list[0] ?? null;
  }

  async update(where: Record<string, any>, partial: Partial<T>): Promise<void> {
    for (const row of this.rows) {
      if (Object.entries(where).every(([k, v]) => row[k] === v)) {
        Object.assign(row, partial);
      }
    }
  }

  async count(opts?: { where?: Record<string, any> }): Promise<number> {
    return (await this.find(opts)).length;
  }

  async softRemove(entity: T): Promise<T> {
    (entity as any).deletedAt = new Date();
    return entity;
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
      orderBy: () => qb,
      take: () => qb,
      getMany: async () => this.rows.filter((r) => !r.deletedAt && filters.every((fn) => fn(r))),
      getOne: async () =>
        this.rows.find((r) => !r.deletedAt && filters.every((fn) => fn(r))) ?? null,
      getRawOne: async () => ({ totalCents: 0 }),
    };
    return qb;
  }
}

function createTenantHarness() {
  const orgRepo = new TenantTestRepo<OrganizationEntity>();
  const memberRepo = new TenantTestRepo<OrganizationMemberEntity>();
  const userRepo = new TenantTestRepo<UserEntity>();
  const projectRepo = new TenantTestRepo<ProjectEntity>();
  const brandKitRepo = new TenantTestRepo<BrandKitEntity>();
  const productRepo = new TenantTestRepo<ProductEntity>();
  const jobRepo = new TenantTestRepo<GenerationJobEntity>();
  const variantRepo = new TenantTestRepo<GenerationVariantEntity>();
  const imageRepo = new TenantTestRepo<GeneratedImageEntity>();
  const videoRepo = new TenantTestRepo<GeneratedVideoEntity>();
  const renderRepo = new TenantTestRepo<RenderEntity>();
  const ugcRepo = new TenantTestRepo<UgcJobEntity>();
  const assetRepo = new TenantTestRepo<AssetEntity>();
  const libraryRepo = new TenantTestRepo<LibraryItemEntity>();
  const shareRepo = new TenantTestRepo<PublicShareEntity>();
  const usageRepo = new TenantTestRepo<UsageLogEntity>();
  const flagRepo = new TenantTestRepo<FeatureFlagEntity>();
  const queueRecordRepo = new TenantTestRepo<QueueJobRecordEntity>();
  const socialAccountRepo = new TenantTestRepo<SocialAccountEntity>();
  const adCampaignRepo = new TenantTestRepo<AdCampaignEntity>();

  const repoMap = new Map<unknown, TenantTestRepo<any>>([
    [OrganizationEntity, orgRepo],
    [OrganizationMemberEntity, memberRepo],
    [UserEntity, userRepo],
    [ProjectEntity, projectRepo],
    [BrandKitEntity, brandKitRepo],
    [ProductEntity, productRepo],
    [GenerationJobEntity, jobRepo],
    [GenerationVariantEntity, variantRepo],
    [GeneratedImageEntity, imageRepo],
    [GeneratedVideoEntity, videoRepo],
    [RenderEntity, renderRepo],
    [UgcJobEntity, ugcRepo],
    [AssetEntity, assetRepo],
    [LibraryItemEntity, libraryRepo],
    [PublicShareEntity, shareRepo],
    [UsageLogEntity, usageRepo],
    [FeatureFlagEntity, flagRepo],
    [QueueJobRecordEntity, queueRecordRepo],
    [SocialAccountEntity, socialAccountRepo],
    [AdCampaignEntity, adCampaignRepo],
  ]);

  const dataSource = {
    getRepository: (entity: unknown) => repoMap.get(entity),
    transaction: async <R>(cb: (m: { getRepository: (e: unknown) => any }) => Promise<R>): Promise<R> =>
      cb({ getRepository: (entity: unknown) => repoMap.get(entity) }),
  };

  const claimedKeys: string[] = [];
  const redisStore = new Map<string, string>();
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
      claimedKeys.push(key);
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

  const realtimeBus = {
    publish: async () => undefined,
  };

  const configService = {
    getOrThrow: (k: string) => {
      if (k === 'redis') {
        return { host: '127.0.0.1', port: 6379, password: '', db: 0, tls: false, keyPrefix: 'test:' };
      }
      if (k === 'auth') {
        return { tokenEncryptionKey: '0123456789abcdef'.repeat(4) };
      }
      if (k === 'app') {
        return { appUrl: 'https://app.adcrex.test' };
      }
      if (k === 'socialOAuth') {
        return {};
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

  const addedBullJobs: Array<{ queueName: string; jobId: string }> = [];
  (queueManager as any).isRedisReady = () => true;
  for (const [qName, origQueue] of (queueManager as any).queues.entries()) {
    void origQueue?.close?.().catch(() => undefined);
    (queueManager as any).queues.set(qName, {
      add: async (_name: string, _payload: unknown, opts: { jobId?: string }) => {
        const jobId = opts.jobId || `bull-${addedBullJobs.length + 1}`;
        addedBullJobs.push({ queueName: qName, jobId });
        return { id: jobId };
      },
      getJob: async () => null,
      close: async () => undefined,
    });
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

  const storageService = {
    getPresignedUploadUrl: async () => ({
      bucket: 'test-bucket',
      objectKey: 'org/upload.png',
      uploadUrl: 'https://uploads.example/put',
      expiresInSec: 900,
    }),
    getStorageSummary: () => ({ provider: 's3' }),
    deleteObject: async () => undefined,
  };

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
    storageService as any,
  );

  const ugcService = new UgcGenerationService(
    ugcRepo as any,
    quotaService,
    queueManager,
    realtimeBus as any,
  );

  const librarySharesService = new LibrarySharesService(
    libraryRepo as any,
    shareRepo as any,
    quotaService,
  );

  const workspacesService = new WorkspacesService(
    dataSource as any,
    orgRepo as any,
    memberRepo as any,
    projectRepo as any,
    brandKitRepo as any,
    productRepo as any,
    userRepo as any,
    configService as any,
  );

  const socialService = new SocialPublishingService(
    socialAccountRepo as any,
    adCampaignRepo as any,
    libraryRepo as any,
    projectRepo as any,
    realtimeBus as any,
    logger as any,
    configService as any,
  );

  return {
    orgRepo,
    projectRepo,
    brandKitRepo,
    productRepo,
    jobRepo,
    variantRepo,
    videoRepo,
    renderRepo,
    ugcRepo,
    assetRepo,
    libraryRepo,
    shareRepo,
    queueRecordRepo,
    socialAccountRepo,
    adCampaignRepo,
    claimedKeys,
    addedBullJobs,
    queueManager,
    quotaService,
    mediaService,
    ugcService,
    librarySharesService,
    workspacesService,
    socialService,
    providerRegistry,
    realtimeBus,
    logger,
  };
}

test('Issue #9: Queue idempotency keys and BullMQ job IDs are strictly isolated per organization', async () => {
  const h = createTenantHarness();
  try {
    const resA = await h.queueManager.enqueue(
      QUEUE_NAMES.IMAGE_GENERATION,
      'generate-image',
      { organizationId: 'org-alpha', prompt: 'A' },
      { organizationId: 'org-alpha', idempotencyKey: 'shared-client-key' },
    );

    const resB = await h.queueManager.enqueue(
      QUEUE_NAMES.IMAGE_GENERATION,
      'generate-image',
      { organizationId: 'org-beta', prompt: 'B' },
      { organizationId: 'org-beta', idempotencyKey: 'shared-client-key' },
    );

    const resADup = await h.queueManager.enqueue(
      QUEUE_NAMES.IMAGE_GENERATION,
      'generate-image',
      { organizationId: 'org-alpha', prompt: 'A' },
      { organizationId: 'org-alpha', idempotencyKey: 'shared-client-key' },
    );

    assert.equal(resA.deduplicated, false);
    assert.equal(resB.deduplicated, false);
    assert.equal(resADup.deduplicated, true);
    assert.notEqual(resA.bullJobId, resB.bullJobId);
    assert.equal(resADup.bullJobId, resA.bullJobId);

    assert.ok(h.claimedKeys.includes('queue:adcrex-image-generation:org-alpha:shared-client-key'));
    assert.ok(h.claimedKeys.includes('queue:adcrex-image-generation:org-beta:shared-client-key'));
    assert.equal(h.queueRecordRepo.rows.length, 2);
    assert.equal(h.queueRecordRepo.rows[0].organizationId, 'org-alpha');
    assert.equal(h.queueRecordRepo.rows[1].organizationId, 'org-beta');
  } finally {
    await h.queueManager.onModuleDestroy();
  }
});

test('Issue #9: GenerationQuotaService and Studio services reject cross-tenant FKs before deducting credits', async () => {
  const h = createTenantHarness();
  try {
    await h.orgRepo.save(
      h.orgRepo.create({ id: 'org-a', name: 'Org A', creditBalance: 100, paygEnabled: false } as any),
    );
    await h.orgRepo.save(
      h.orgRepo.create({ id: 'org-b', name: 'Org B', creditBalance: 100, paygEnabled: false } as any),
    );

    const projB = await h.projectRepo.save(
      h.projectRepo.create({ id: 'proj-b', organizationId: 'org-b', name: 'B Project' } as any),
    );
    const kitB = await h.brandKitRepo.save(
      h.brandKitRepo.create({ id: 'kit-b', organizationId: 'org-b', name: 'B Kit', domain: 'b.com' } as any),
    );
    const prodB = await h.productRepo.save(
      h.productRepo.create({ id: 'prod-b', organizationId: 'org-b', name: 'B Prod', brand: 'B' } as any),
    );
    const assetB = await h.assetRepo.save(
      h.assetRepo.create({ id: 'asset-b', organizationId: 'org-b', assetType: 'audio', source: 'upload' } as any),
    );
    const jobB = await h.jobRepo.save(
      h.jobRepo.create({ id: 'job-b', organizationId: 'org-b', userId: 'u-b', jobType: 'image' } as any),
    );

    await assert.rejects(
      () =>
        h.quotaService.reserveAndCreateJob({
          organizationId: 'org-a',
          userId: 'u-a',
          projectId: projB.id,
          jobType: 'image',
          capability: 'image',
          featureFlagKey: 'studio.image_generation',
          creditsRequired: 4,
        }),
      NotFoundException,
    );

    await assert.rejects(
      () =>
        h.quotaService.reserveAndCreateJob({
          organizationId: 'org-a',
          userId: 'u-a',
          brandKitId: kitB.id,
          jobType: 'image',
          capability: 'image',
          featureFlagKey: 'studio.image_generation',
          creditsRequired: 4,
        }),
      NotFoundException,
    );

    await assert.rejects(
      () =>
        h.quotaService.reserveAndCreateJob({
          organizationId: 'org-a',
          userId: 'u-a',
          productId: prodB.id,
          jobType: 'image',
          capability: 'image',
          featureFlagKey: 'studio.image_generation',
          creditsRequired: 4,
        }),
      NotFoundException,
    );

    await assert.rejects(
      () =>
        h.ugcService.enqueueGeneration('org-a', 'u-a', {
          actorId: 'a1',
          actorName: 'Actor',
          scriptText: 'Hello world script test',
          audioAssetId: assetB.id,
        } as any),
      NotFoundException,
    );

    await assert.rejects(
      () =>
        h.mediaService.presignAndRegisterAsset('org-a', 'u-a', {
          projectId: projB.id,
          assetType: 'image',
          filename: 'test.png',
          mimeType: 'image/png',
          byteSize: 1024,
        } as any),
      NotFoundException,
    );

    await assert.rejects(
      () =>
        h.librarySharesService.createLibraryItem('org-a', 'u-a', {
          itemType: 'image',
          title: 'Cross-tenant item',
          brandName: 'Brand',
          generationJobId: jobB.id,
        } as any),
      NotFoundException,
    );

    await assert.rejects(
      () =>
        h.librarySharesService.createLibraryItem('org-a', 'u-a', {
          itemType: 'image',
          title: 'Cross-tenant asset item',
          brandName: 'Brand',
          assetId: assetB.id,
        } as any),
      NotFoundException,
    );

    const orgA = await h.orgRepo.findOne({ where: { id: 'org-a' } });
    assert.equal(orgA?.creditBalance, 100, 'Org A credits must remain untouched when FK validation fails');
  } finally {
    await h.queueManager.onModuleDestroy();
  }
});

test('Issue #9: PublicShare does not leak a cross-tenant library item if mismatched', async () => {
  const h = createTenantHarness();
  try {
    const foreignItem = await h.libraryRepo.save(
      h.libraryRepo.create({
        id: 'lib-b',
        organizationId: 'org-b',
        title: 'Secret Brand Creative',
        brandName: 'Secret Co',
        itemType: 'image',
        channel: 'TikTok',
        aspectRatio: '9:16',
        badgeLabel: 'IMG',
      } as any),
    );

    await h.shareRepo.save(
      h.shareRepo.create({
        id: 'share-a',
        organizationId: 'org-a',
        libraryItemId: foreignItem.id,
        shareSlug: 'slug-org-a',
        title: 'Share Title',
        isPublic: true,
        allowRemix: true,
        viewCount: 0,
        libraryItem: foreignItem,
      } as any),
    );

    const view = await h.librarySharesService.viewPublicShare('slug-org-a');
    assert.equal(view.item, null);
  } finally {
    await h.queueManager.onModuleDestroy();
  }
});

test('Issue #9: WorkspacesService rejects cross-tenant FK IDs and duplicate Shopify domains', async () => {
  const h = createTenantHarness();
  try {
    await h.orgRepo.save(
      h.orgRepo.create({
        id: 'org-a',
        name: 'Org A',
        slug: 'org-a',
        ownerId: 'u-a',
        shopifyDomain: 'acme-shop.myshopify.com',
      } as any),
    );
    await h.orgRepo.save(
      h.orgRepo.create({
        id: 'org-b',
        name: 'Org B',
        slug: 'org-b',
        ownerId: 'u-b',
        shopifyDomain: null,
      } as any),
    );

    const projA = await h.projectRepo.save(
      h.projectRepo.create({ id: 'proj-a', organizationId: 'org-a', name: 'Proj A' } as any),
    );
    const kitA = await h.brandKitRepo.save(
      h.brandKitRepo.create({ id: 'kit-a', organizationId: 'org-a', name: 'Kit A', domain: 'a.com' } as any),
    );
    const projB = await h.projectRepo.save(
      h.projectRepo.create({ id: 'proj-b', organizationId: 'org-b', name: 'Proj B' } as any),
    );
    const prodB = await h.productRepo.save(
      h.productRepo.create({ id: 'prod-b', organizationId: 'org-b', name: 'Prod B', brand: 'B' } as any),
    );

    await assert.rejects(
      () =>
        h.workspacesService.createProject('org-b', 'u-b', {
          name: 'Rogue Project',
          defaultBrandKitId: kitA.id,
        }),
      NotFoundException,
    );

    await assert.rejects(
      () =>
        h.workspacesService.updateProject('org-b', projB.id, 'u-b', {
          defaultBrandKitId: kitA.id,
        }),
      NotFoundException,
    );

    await assert.rejects(
      () =>
        h.workspacesService.createBrandKit('org-b', 'u-b', {
          name: 'Rogue Kit',
          domain: 'b.com',
          projectId: projA.id,
        }),
      NotFoundException,
    );

    await assert.rejects(
      () =>
        h.workspacesService.createProduct('org-b', 'u-b', {
          name: 'Rogue Product',
          brand: 'B',
          brandKitId: kitA.id,
        }),
      NotFoundException,
    );

    await assert.rejects(
      () =>
        h.workspacesService.updateProduct('org-b', prodB.id, 'u-b', {
          brandKitId: kitA.id,
        }),
      NotFoundException,
    );

    await assert.rejects(
      () =>
        h.workspacesService.connectShopify('org-b', 'u-b', {
          shopifyDomain: 'ACME-SHOP.myshopify.com',
          accessToken: 'shpat_secret_123456',
          verifyConnection: false,
        }),
      ConflictException,
    );

    // Owning org can update its own Shopify connection without conflict
    const ownUpdate = await h.workspacesService.connectShopify('org-a', 'u-a', {
      shopifyDomain: 'acme-shop.myshopify.com',
      accessToken: 'shpat_rotated_123456',
      verifyConnection: false,
    });
    assert.equal(ownUpdate.shopifyDomain, 'acme-shop.myshopify.com');
  } finally {
    await h.queueManager.onModuleDestroy();
  }
});

test('Issue #9: SocialPublishingService rejects cross-tenant projectId on ad campaign creation', async () => {
  const h = createTenantHarness();
  try {
    await h.projectRepo.save(
      h.projectRepo.create({ id: 'proj-a', organizationId: 'org-a', name: 'Org A Proj' } as any),
    );

    await assert.rejects(
      () =>
        h.socialService.createCampaign('org-b', 'u-b', {
          campaignName: 'Cross-Tenant Campaign',
          projectId: 'proj-a',
        }),
      ForbiddenException,
    );
  } finally {
    await h.queueManager.onModuleDestroy();
  }
});

test('Issue #9: GenerationWorkersProcessor syncVariantCompletion and record updates stay scoped to organizationId', async () => {
  const h = createTenantHarness();
  try {
    await h.variantRepo.save(
      h.variantRepo.create({
        id: 'var-b',
        generationJobId: 'job-shared',
        organizationId: 'org-b',
        status: 'completed',
        variantIndex: 1,
      } as any),
    );
    await h.jobRepo.save(
      h.jobRepo.create({
        id: 'job-shared',
        organizationId: 'org-a',
        userId: 'u-a',
        jobType: 'image',
        status: 'processing',
      } as any),
    );
    await h.videoRepo.save(
      h.videoRepo.create({
        id: 'vid-b',
        organizationId: 'org-b',
        generationJobId: 'job-b',
        status: 'processing',
      } as any),
    );

    const processor = new GenerationWorkersProcessor(
      { resolveExecutionContext: async () => ({ settings: {}, provider: { baseUrl: '' }, apiKey: '' }) } as any,
      h.queueManager,
      {} as any,
      h.realtimeBus as any,
      h.assetRepo as any,
      h.variantRepo as any,
      {} as any,
      h.videoRepo as any,
      h.renderRepo as any,
      h.ugcRepo as any,
      h.logger as any,
    );

    // Trying to update video owned by org-b from an org-a job must NOT touch org-b's video
    await h.videoRepo.update({ id: 'vid-b', organizationId: 'org-a' }, { status: 'completed' });
    const untouchedVideo = await h.videoRepo.findOne({ where: { id: 'vid-b' } });
    assert.equal(untouchedVideo?.status, 'processing');

    // syncVariantCompletion scoped to org-a must not count org-b's variant
    await (processor as any).syncVariantCompletion({
      organizationId: 'org-a',
      generationJobId: 'job-shared',
      providerSlug: 'fal_ai',
      fallbackUsed: false,
    });

    const jobA = await h.jobRepo.findOne({ where: { id: 'job-shared' } });
    assert.equal(jobA?.status, 'processing');
  } finally {
    await h.queueManager.onModuleDestroy();
  }
});

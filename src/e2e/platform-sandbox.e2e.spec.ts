import 'reflect-metadata';
import {
  MiddlewareConsumer,
  Module,
  type NestModule,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, NestFactory, Reflector } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import type { EventEmitter } from 'node:events';
import { createHmac } from 'node:crypto';
import dns from 'node:dns/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import assert from 'node:assert/strict';
import test, { mock } from 'node:test';
import Stripe from 'stripe';
import { GlobalExceptionFilter } from '../common/filters/global-exception.filter';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { RequestIdMiddleware } from '../common/middleware/request-id.middleware';
import { encryptSecret } from '../common/security/crypto.util';
import { validateEnv } from '../config/env.schema';
import { buildTypedConfig } from '../config/configuration';
import {
  PaymentHistoryEntity,
  PricingPlanEntity,
  SubscriptionEntity,
  UsageLogEntity,
} from '../database/entities/billing.entities';
import {
  BrandKitEntity,
  CompetitorAdEntity,
  ProductEntity,
  TrackedCompetitorEntity,
} from '../database/entities/brand-commerce.entities';
import {
  AssetEntity,
  GeneratedImageEntity,
  GeneratedVideoEntity,
  GenerationJobEntity,
  GenerationVariantEntity,
  LibraryItemEntity,
  RenderEntity,
  SeoBlogPostEntity,
  UgcJobEntity,
} from '../database/entities/media-generation.entities';
import {
  AdminSettingEntity,
  FeatureFlagEntity,
  ProviderEntity,
  ProviderSettingEntity,
  WebhookEventEntity,
} from '../database/entities/platform-admin.entities';
import {
  OrganizationEntity,
  OrganizationMemberEntity,
  ProjectEntity,
} from '../database/entities/identity.entities';
import {
  AdCampaignEntity,
  SocialAccountEntity,
} from '../database/entities/social-ads.entities';
import { JwtAuthGuard } from '../modules/auth/guards/jwt-auth.guard';
import { OrgAccessGuard } from '../modules/auth/guards/org-access.guard';
import { SystemRolesGuard } from '../modules/auth/guards/system-roles.guard';
import {
  BillingController,
  PublicBillingCatalogController,
} from '../modules/billing/billing.controller';
import { BillingService } from '../modules/billing/billing.service';
import { StripeClientService } from '../modules/billing/stripe-client.service';
import { CompetitorController } from '../modules/competitor/competitor.controller';
import { CompetitorService } from '../modules/competitor/competitor.service';
import {
  CreateCompetitorAdDto,
  CreateCompetitorDto,
  RemixCompetitorAdDto,
  ToggleSavedAdDto,
} from '../modules/competitor/dto/competitor.dto';
import { GenerationQuotaService } from '../modules/media-generation/generation-quota.service';
import { PresignAssetUploadDto } from '../modules/media-generation/dto/media-generation.dto';
import { MediaGenerationController } from '../modules/media-generation/media-generation.controller';
import { MediaGenerationService } from '../modules/media-generation/media-generation.service';
import { LibrarySharesService } from '../modules/media-generation/library-shares.service';
import { CreatifyAdapter } from '../modules/providers/adapters/creatify.adapter';
import { FalAiAdapter } from '../modules/providers/adapters/fal-ai.adapter';
import { FluxAdapter } from '../modules/providers/adapters/flux.adapter';
import { HeyGenAdapter } from '../modules/providers/adapters/heygen.adapter';
import { NanoBananaAdapter } from '../modules/providers/adapters/nano-banana.adapter';
import { ShotstackAdapter } from '../modules/providers/adapters/shotstack.adapter';
import { ProviderRegistryService } from '../modules/providers/provider-registry.service';
import { ProviderRouterService } from '../modules/providers/provider-router.service';
import { QueueManagerService } from '../modules/queues/queue-manager.service';
import { RealtimeBusService, type RealtimeJobEvent } from '../modules/realtime/realtime-bus.service';
import { RedisService } from '../modules/redis/redis.service';
import { GenerateSeoPostDto, UpdateSeoPostDto } from '../modules/seo-content/dto/seo-content.dto';
import { SeoContentController } from '../modules/seo-content/seo-content.controller';
import { SeoContentService } from '../modules/seo-content/seo-content.service';
import {
  CreateAdCampaignDto,
  StartSocialOAuthDto,
  UpdateAdCampaignDto,
  UpdateCampaignStatusDto,
} from '../modules/social-publishing/dto/social-publishing.dto';
import {
  AdsUploadController,
  SocialOAuthCallbackController,
  WorkspaceSocialAccountsController,
} from '../modules/social-publishing/social-publishing.controller';
import { SocialPublishingService } from '../modules/social-publishing/social-publishing.service';
import { StorageService } from '../modules/storage/storage.service';
import { WebhooksController } from '../modules/webhooks/webhooks.controller';
import { WebhooksService } from '../modules/webhooks/webhooks.service';

// --- Lightweight In-Memory TypeORM Repository & DataSource Mock ---

class InMemoryQueryBuilder<T extends Record<string, any>> {
  private readonly filters: Array<(row: T) => boolean> = [];
  private selectAlias: string | null = null;
  private sumField: string | null = null;
  private orderField: string | null = null;
  private orderDir: 'ASC' | 'DESC' = 'DESC';

  constructor(private readonly rows: T[]) {}

  setLock(): this {
    return this;
  }

  select(expr: string, alias: string): this {
    this.selectAlias = alias;
    const match = expr.match(/SUM\([a-zA-Z0-9_]+\.([a-zA-Z0-9_]+)\)/i);
    this.sumField = match ? match[1] : null;
    return this;
  }

  where(clause: string, params: Record<string, any> = {}): this {
    return this.andWhere(clause, params);
  }

  andWhere(clause: string, params: Record<string, any> = {}): this {
    this.filters.push((row) => matchSqlClause(row, clause, params));
    return this;
  }

  orderBy(field: string, dir: 'ASC' | 'DESC' = 'ASC'): this {
    this.orderField = field.includes('.') ? field.split('.')[1] : field;
    this.orderDir = dir;
    return this;
  }

  addOrderBy(): this {
    return this;
  }

  take(): this {
    return this;
  }

  async getOne(): Promise<T | null> {
    const list = await this.getMany();
    return list[0] ?? null;
  }

  async getMany(): Promise<T[]> {
    let out = this.rows.filter((r) => !r.deletedAt && this.filters.every((fn) => fn(r)));
    if (this.orderField) {
      const key = toCamel(this.orderField);
      const dir = this.orderDir === 'ASC' ? 1 : -1;
      out = [...out].sort((a, b) => {
        const av = a[key] ?? a[this.orderField!];
        const bv = b[key] ?? b[this.orderField!];
        if (av === bv) return 0;
        return av > bv ? dir : -dir;
      });
    }
    return out;
  }

  async getRawOne<R>(): Promise<R | undefined> {
    const matched = await this.getMany();
    if (this.selectAlias && this.sumField) {
      const camelField = toCamel(this.sumField);
      const total = matched.reduce((acc, r) => acc + Number(r[camelField] ?? 0), 0);
      return { [this.selectAlias]: total } as unknown as R;
    }
    return undefined;
  }
}

function toCamel(col: string): string {
  return col.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase());
}

function matchSqlClause(row: Record<string, any>, rawClause: string, params: Record<string, any>): boolean {
  const clause = rawClause.trim();
  if (clause.includes('IS NULL')) {
    const col = clause.split(/\s+/)[0].split('.').pop()!;
    return row[toCamel(col)] == null;
  }
  if (clause.includes('>= :')) {
    const m = clause.match(/([a-zA-Z0-9_]+)\s*>=\s*:([a-zA-Z0-9_]+)/);
    if (m) {
      const val = row[toCamel(m[1])];
      return new Date(val).getTime() >= new Date(params[m[2]]).getTime();
    }
  }
  if (clause.startsWith('(') && clause.includes(' OR ')) {
    const parts = clause.slice(1, -1).split(' OR ');
    return parts.some((p) => matchSqlClause(row, p, params));
  }
  if (clause.includes(' LIKE :')) {
    const m = clause.match(/([a-zA-Z0-9_]+)\s+LIKE\s+:([a-zA-Z0-9_]+)/i);
    if (m) {
      const val = String(row[toCamel(m[1])] ?? '').toLowerCase();
      const pat = String(params[m[2]] ?? '').toLowerCase().replace(/^%|%$/g, '');
      return val.includes(pat);
    }
  }
  const eq = clause.match(/([a-zA-Z0-9_]+)\s*=\s*:([a-zA-Z0-9_]+)/);
  if (eq) {
    return row[toCamel(eq[1])] === params[eq[2]];
  }
  return true;
}

class InMemoryRepository<T extends Record<string, any>> {
  private seq = 1;
  constructor(readonly items: T[] = []) {}

  create(partial: Partial<T>): T {
    const now = new Date();
    return {
      id: (partial.id as string | undefined) || `00000000-0000-4000-8000-${String(this.seq++).padStart(12, '0')}`,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      ...partial,
    } as unknown as T;
  }

  async save(entity: T): Promise<T> {
    if (!entity.id) {
      Object.assign(entity, this.create(entity));
    }
    (entity as Record<string, any>).updatedAt = new Date();
    const idx = this.items.findIndex((x) => x.id === entity.id);
    if (idx >= 0) {
      this.items[idx] = entity;
    } else {
      this.items.push(entity);
    }
    return entity;
  }

  async find(options?: { where?: Record<string, any>; withDeleted?: boolean; order?: Record<string, string> }): Promise<T[]> {
    let out = this.items.filter((row) => {
      if (!options?.withDeleted && row.deletedAt) return false;
      if (!options?.where) return true;
      return Object.entries(options.where).every(([k, v]) => row[k] === v);
    });
    if (options?.order) {
      const [field, dir] = Object.entries(options.order)[0];
      out = [...out].sort((a, b) => {
        if (a[field] === b[field]) return 0;
        return dir === 'ASC' ? (a[field] > b[field] ? 1 : -1) : a[field] < b[field] ? 1 : -1;
      });
    }
    return out;
  }

  async findOne(options: { where: Record<string, any>; withDeleted?: boolean; order?: Record<string, string> }): Promise<T | null> {
    const list = await this.find(options);
    return list[0] ?? null;
  }

  async update(where: Record<string, any>, partial: Partial<T>): Promise<void> {
    for (const row of this.items) {
      if (Object.entries(where).every(([k, v]) => row[k] === v)) {
        Object.assign(row, partial);
      }
    }
  }

  async softRemove(entity: T): Promise<T> {
    (entity as Record<string, any>).deletedAt = new Date();
    return this.save(entity);
  }

  async restore(id: string): Promise<void> {
    const row = this.items.find((x) => x.id === id);
    if (row) (row as Record<string, any>).deletedAt = null;
  }

  createQueryBuilder(): InMemoryQueryBuilder<T> {
    return new InMemoryQueryBuilder(this.items);
  }
}

// --- Helpers ---

async function readJsonBody(req: IncomingMessage): Promise<any> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(json),
  });
  res.end(json);
}

// --- E2E Test Suite ---

test('Phase 6 E2E: provider sandbox failover + full Nest HTTP API lifecycle + security hardening', async () => {
  const origDnsLookup = dns.lookup.bind(dns);
  const dnsStub = mock.method(dns, 'lookup', async (hostname: string, opts?: any) => {
    if (
      hostname === 'cdn.adcrex.test' ||
      hostname === 'cdn.shotstack.test' ||
      hostname === 'glowlabs.example.com'
    ) {
      return [{ address: '93.184.216.34', family: 4 }];
    }
    return origDnsLookup(hostname, opts);
  });
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  const sandboxUrls: Record<string, string> = {};
  const sandboxHits = new Map<string, number>();

  // 1. Boot local HTTP Provider Sandbox server covering all 7 AI/Render/OAuth providers
  const sandboxServer: Server = createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const path = reqUrl.pathname;
    sandboxHits.set(path, (sandboxHits.get(path) ?? 0) + 1);

    // Nano Banana -> simulate 500 error so ProviderRouter triggers failover to Flux
    if (path.startsWith('/nano-banana')) {
      return sendJson(res, 500, { error: { message: 'Nano Banana upstream overloaded' } });
    }

    // Flux submit + poll
    if (path === '/flux/flux-pro-1.1' && req.method === 'POST') {
      await readJsonBody(req);
      return sendJson(res, 200, {
        id: 'flux-job-101',
        polling_url: `${sandboxUrls.base}/flux/get_result?id=flux-job-101`,
      });
    }
    if (path === '/flux/get_result' && req.method === 'GET') {
      return sendJson(res, 200, {
        id: 'flux-job-101',
        status: 'Ready',
        result: { sample: 'https://cdn.adcrex.test/flux-job-101.png', seed: 42 },
      });
    }

    // Fal.ai submit + poll status + fetch result
    if (path === '/fal/fal-ai/kling-video/v2/master/text-to-video' && req.method === 'POST') {
      await readJsonBody(req);
      return sendJson(res, 200, {
        request_id: 'fal-req-202',
        status_url: `${sandboxUrls.base}/fal/requests/fal-req-202/status`,
        response_url: `${sandboxUrls.base}/fal/requests/fal-req-202`,
      });
    }
    if (path === '/fal/requests/fal-req-202/status' && req.method === 'GET') {
      return sendJson(res, 200, {
        status: 'COMPLETED',
        response_url: `${sandboxUrls.base}/fal/requests/fal-req-202`,
      });
    }
    if (path === '/fal/requests/fal-req-202' && req.method === 'GET') {
      return sendJson(res, 200, {
        video: { url: 'https://cdn.adcrex.test/fal-req-202.mp4' },
        thumbnail: { url: 'https://cdn.adcrex.test/fal-req-202.jpg' },
      });
    }

    // Shotstack submit + status poll
    if (path === '/shotstack/stage/render' && req.method === 'POST') {
      await readJsonBody(req);
      return sendJson(res, 201, {
        success: true,
        response: { id: 'ss-render-303', message: 'Render Queued' },
      });
    }
    if (path === '/shotstack/stage/render/ss-render-303' && req.method === 'GET') {
      return sendJson(res, 200, {
        success: true,
        response: {
          id: 'ss-render-303',
          status: 'done',
          url: 'https://cdn.adcrex.test/ss-render-303.mp4',
          thumbnail: 'https://cdn.adcrex.test/ss-render-303.jpg',
          renderTime: 3.4,
        },
      });
    }

    // HeyGen -> simulate 503 outage to exercise failover to Creatify
    if (path.startsWith('/heygen')) {
      return sendJson(res, 503, { error: { message: 'HeyGen queue full' } });
    }

    // Creatify submit + poll
    if (path === '/creatify/lipsyncs/' && req.method === 'POST') {
      await readJsonBody(req);
      return sendJson(res, 201, { id: 'creatify-404', status: 'pending' });
    }
    if (path === '/creatify/lipsyncs/creatify-404/' && req.method === 'GET') {
      return sendJson(res, 200, {
        id: 'creatify-404',
        status: 'done',
        video_output: 'https://cdn.adcrex.test/creatify-404.mp4',
        video_thumbnail: 'https://cdn.adcrex.test/creatify-404.jpg',
      });
    }

    // Gemini LLM SEO response
    if (path.includes('/models/gemini-2.5-flash:generateContent') && req.method === 'POST') {
      await readJsonBody(req);
      return sendJson(res, 200, {
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    title: 'UGC Performance Playbook for 2026 Growth Teams',
                    outline: ['Hook Architecture', 'Creator Pacing', 'Conversion Testing'],
                    metaDescription: 'Scale high-converting UGC video ads using structured testing.',
                    contentMarkdown:
                      '# UGC Performance Playbook for 2026 Growth Teams\n\n## Hook Architecture\nTest three distinct opening frames before scaling media spend across paid channels.\n\n## Creator Pacing\nDeliver product proof inside the first four seconds.',
                  }),
                },
              ],
            },
          },
        ],
      });
    }

    // Social OAuth token exchange sandbox
    if (path === '/oauth/token' && req.method === 'POST') {
      return sendJson(res, 200, {
        access_token: 'meta-sandbox-token-xyz-999',
        refresh_token: 'meta-sandbox-refresh-xyz-111',
        expires_in: 3600,
        account_id: 'act_889900',
        account_name: 'AdCrex Growth Business Manager',
        scope: 'ads_management,ads_read',
      });
    }

    return sendJson(res, 404, { error: `Unhandled sandbox route ${path}` });
  });

  await new Promise<void>((resolve) => sandboxServer.listen(0, '127.0.0.1', resolve));
  const sandboxAddress = sandboxServer.address();
  assert(sandboxAddress && typeof sandboxAddress === 'object');
  const sandboxBase = `http://127.0.0.1:${sandboxAddress.port}`;
  sandboxUrls.base = sandboxBase;

  // 2. Env & Repositories setup
  const testStripeWebhookSecret = 'whsec_test_adcrex_secret_123456';
  const testShotstackWebhookSecret = 'shotstack_wh_secret_e2e';
  const rawEnv = validateEnv({
    NODE_ENV: 'test',
    PORT: '3000',
    APP_URL: 'https://api.adcrex.test',
    FRONTEND_URL: 'https://app.adcrex.test',
    JWT_ACCESS_SECRET: 'e2e-test-jwt-access-secret-at-least-32chars',
    JWT_REFRESH_SECRET: 'e2e-test-jwt-refresh-secret-at-least-32chars',
    TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    NANO_BANANA_API_KEY: 'nb-key',
    FLUX_API_KEY: 'flux-key',
    FAL_AI_API_KEY: 'fal-key',
    SHOTSTACK_API_KEY: 'ss-key',
    SHOTSTACK_ENV: 'stage',
    HEYGEN_API_KEY: 'hg-key',
    CREATIFY_API_ID: 'cr-id',
    CREATIFY_API_KEY: 'cr-key',
    GEMINI_API_KEY: 'gem-key',
    STRIPE_SECRET_KEY: 'sk_test_e2e_dummy',
    STRIPE_WEBHOOK_SECRET: testStripeWebhookSecret,
    META_APP_ID: 'meta-app-123',
    META_APP_SECRET: 'meta-secret-456',
  });
  const typedConfig = buildTypedConfig(rawEnv);

  const mockConfigService = {
    getOrThrow: (key: keyof ReturnType<typeof buildTypedConfig>) => typedConfig[key],
    get: (key: keyof ReturnType<typeof buildTypedConfig>) => typedConfig[key],
  };

  const mockPinoLogger = {
    setContext: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
    debug: () => undefined,
  };

  const mockRedisService = {
    client: { status: 'end' },
    pubClient: { status: 'end' },
    subClient: { status: 'end', on: () => undefined } as unknown as EventEmitter,
    getJson: async () => null,
    setJson: async () => undefined,
    del: async () => undefined,
  };

  const enqueuedJobs: Array<{ queue: string; name: string; payload: any }> = [];
  const cancelledJobIds = new Set<string>();
  const mockQueueManager = {
    enqueue: async (queue: string, name: string, payload: any) => {
      if (payload?.generationJobId && cancelledJobIds.has(payload.generationJobId)) {
        throw new Error('Generation job was cancelled.');
      }
      enqueuedJobs.push({ queue, name, payload });
      return { bullJobId: `job-${enqueuedJobs.length}`, queueName: queue, deduplicated: false };
    },
    isGenerationJobCancelled: async (generationJobId: string, organizationId?: string) => {
      if (cancelledJobIds.has(generationJobId)) return true;
      const job = await jobRepo.findOne({
        where: organizationId ? { id: generationJobId, organizationId } : { id: generationJobId },
      });
      if (!job) return false;
      return job.status === 'cancelled' || (job.creditsReserved > 0 && job.creditsCharged === 0);
    },
    cancelGenerationQueueJobs: async (generationJobId: string) => {
      cancelledJobIds.add(generationJobId);
      let removedCount = 0;
      for (let i = enqueuedJobs.length - 1; i >= 0; i -= 1) {
        if (enqueuedJobs[i]?.payload?.generationJobId === generationJobId) {
          enqueuedJobs.splice(i, 1);
          removedCount += 1;
        }
      }
      return { removedCount };
    },
  };

  // Seeded in-memory tables
  const orgId = '11111111-1111-4111-8111-111111111111';
  const userId = '22222222-2222-4222-8222-222222222222';
  const brandKitId = '33333333-3333-4333-8333-333333333333';

  const orgRepo = new InMemoryRepository<OrganizationEntity>();
  await orgRepo.save(
    orgRepo.create({
      id: orgId,
      name: 'AdCrex E2E Studio',
      slug: 'adcrex-e2e',
      ownerUserId: userId,
      creditBalance: 100,
      paygEnabled: false,
      paygSpendingCapCents: 10000,
      planSlug: 'starter',
      stripeCustomerId: 'cus_e2e_123',
    } as any),
  );

  const memberRepo = new InMemoryRepository<OrganizationMemberEntity>();
  await memberRepo.save(
    memberRepo.create({
      organizationId: orgId,
      userId,
      role: 'owner',
    } as any),
  );

  const brandKitRepo = new InMemoryRepository<BrandKitEntity>();
  await brandKitRepo.save(
    brandKitRepo.create({
      id: brandKitId,
      organizationId: orgId,
      name: 'Lume Skincare',
      domain: 'lumeskin.test',
      primaryColor: '#141414',
      secondaryColor: '#EB6308',
      voiceTone: 'Direct & Plain-Spoken',
    } as any),
  );

  const planRepo = new InMemoryRepository<PricingPlanEntity>();
  await planRepo.save(
    planRepo.create({
      slug: 'starter',
      name: 'Starter',
      monthlyPriceCents: 4900,
      annualPriceCents: 3900,
      includedCredits: 500,
      isActive: true,
      sortOrder: 1,
    } as any),
  );

  const providerRepo = new InMemoryRepository<ProviderEntity>();
  const settingRepo = new InMemoryRepository<ProviderSettingEntity>();
  const seededProviders: Array<Partial<ProviderEntity>> = [
    {
      id: 'prov-nb',
      slug: 'nano_banana',
      displayName: 'Nano Banana',
      capability: 'image',
      isEnabled: true,
      priority: 10,
      baseUrl: `${sandboxBase}/nano-banana`,
      supportsFallback: true,
      fallbackProviderSlug: 'flux',
      timeoutMs: 5000,
      rateLimitRpm: 100,
      healthStatus: 'healthy',
    },
    {
      id: 'prov-flux',
      slug: 'flux',
      displayName: 'Flux Pro',
      capability: 'image',
      isEnabled: true,
      priority: 20,
      baseUrl: `${sandboxBase}/flux`,
      supportsFallback: false,
      timeoutMs: 5000,
      rateLimitRpm: 100,
      healthStatus: 'healthy',
    },
    {
      id: 'prov-fal',
      slug: 'fal_ai',
      displayName: 'Fal.ai',
      capability: 'video',
      isEnabled: true,
      priority: 10,
      baseUrl: `${sandboxBase}/fal`,
      supportsFallback: false,
      timeoutMs: 5000,
      rateLimitRpm: 100,
      healthStatus: 'healthy',
    },
    {
      id: 'prov-ss',
      slug: 'shotstack',
      displayName: 'Shotstack',
      capability: 'render',
      isEnabled: true,
      priority: 10,
      baseUrl: `${sandboxBase}/shotstack/stage`,
      supportsFallback: false,
      timeoutMs: 5000,
      rateLimitRpm: 100,
      healthStatus: 'healthy',
    },
    {
      id: 'prov-hg',
      slug: 'heygen',
      displayName: 'HeyGen',
      capability: 'ugc',
      isEnabled: true,
      priority: 10,
      baseUrl: `${sandboxBase}/heygen/v2`,
      supportsFallback: true,
      fallbackProviderSlug: 'creatify',
      timeoutMs: 5000,
      rateLimitRpm: 100,
      healthStatus: 'healthy',
    },
    {
      id: 'prov-cr',
      slug: 'creatify',
      displayName: 'Creatify',
      capability: 'ugc',
      isEnabled: true,
      priority: 20,
      baseUrl: `${sandboxBase}/creatify`,
      supportsFallback: false,
      timeoutMs: 5000,
      rateLimitRpm: 100,
      healthStatus: 'healthy',
    },
    {
      id: 'prov-gem',
      slug: 'gemini',
      displayName: 'Google Gemini',
      capability: 'llm',
      isEnabled: true,
      priority: 10,
      baseUrl: `${sandboxBase}/v1beta`,
      supportsFallback: false,
      timeoutMs: 5000,
      rateLimitRpm: 100,
      healthStatus: 'healthy',
    },
  ];
  for (const p of seededProviders) {
    await providerRepo.save(providerRepo.create(p));
    await settingRepo.save(
      settingRepo.create({
        providerId: p.id!,
        settingKey: '__e2e_local_sandbox',
        isSecret: false,
        settingValueJson: true,
      } as any),
    );
  }
  await settingRepo.save(
    settingRepo.create({
      providerId: 'prov-ss',
      settingKey: 'webhook_secret',
      isSecret: true,
      encryptedValue: encryptSecret(testShotstackWebhookSecret, typedConfig.auth.tokenEncryptionKey),
    } as any),
  );

  const adminSettingRepo = new InMemoryRepository<AdminSettingEntity>();
  const flagRepo = new InMemoryRepository<FeatureFlagEntity>();
  const subRepo = new InMemoryRepository<SubscriptionEntity>();
  const paymentRepo = new InMemoryRepository<PaymentHistoryEntity>();
  const usageRepo = new InMemoryRepository<UsageLogEntity>();
  const webhookRepo = new InMemoryRepository<WebhookEventEntity>();
  const jobRepo = new InMemoryRepository<GenerationJobEntity>();
  const variantRepo = new InMemoryRepository<GenerationVariantEntity>();
  const renderRepo = new InMemoryRepository<RenderEntity>();
  const ugcRepo = new InMemoryRepository<UgcJobEntity>();
  const videoRepo = new InMemoryRepository<GeneratedVideoEntity>();
  const imageRepo = new InMemoryRepository<GeneratedImageEntity>();
  const assetRepo = new InMemoryRepository<AssetEntity>();
  const libraryRepo = new InMemoryRepository<LibraryItemEntity>();
  const productRepo = new InMemoryRepository<ProductEntity>();
  const seoRepo = new InMemoryRepository<SeoBlogPostEntity>();
  const competitorRepo = new InMemoryRepository<TrackedCompetitorEntity>();
  const competitorAdRepo = new InMemoryRepository<CompetitorAdEntity>();
  const socialAccountRepo = new InMemoryRepository<SocialAccountEntity>();
  const adCampaignRepo = new InMemoryRepository<AdCampaignEntity>();
  const projectRepo = new InMemoryRepository<ProjectEntity>();

  const repoRegistry = new Map<unknown, InMemoryRepository<any>>([
    [OrganizationEntity, orgRepo],
    [OrganizationMemberEntity, memberRepo],
    [ProjectEntity, projectRepo],
    [BrandKitEntity, brandKitRepo],
    [PricingPlanEntity, planRepo],
    [ProviderEntity, providerRepo],
    [ProviderSettingEntity, settingRepo],
    [AdminSettingEntity, adminSettingRepo],
    [FeatureFlagEntity, flagRepo],
    [SubscriptionEntity, subRepo],
    [PaymentHistoryEntity, paymentRepo],
    [UsageLogEntity, usageRepo],
    [WebhookEventEntity, webhookRepo],
    [GenerationJobEntity, jobRepo],
    [GenerationVariantEntity, variantRepo],
    [RenderEntity, renderRepo],
    [UgcJobEntity, ugcRepo],
    [GeneratedVideoEntity, videoRepo],
    [GeneratedImageEntity, imageRepo],
    [AssetEntity, assetRepo],
    [LibraryItemEntity, libraryRepo],
    [ProductEntity, productRepo],
    [SeoBlogPostEntity, seoRepo],
    [TrackedCompetitorEntity, competitorRepo],
    [CompetitorAdEntity, competitorAdRepo],
    [SocialAccountEntity, socialAccountRepo],
    [AdCampaignEntity, adCampaignRepo],
  ]);

  const mockDataSource = {
    isInitialized: true,
    getRepository: (entity: unknown) => repoRegistry.get(entity),
    transaction: async <R>(cb: (manager: { getRepository: (e: unknown) => any }) => Promise<R>): Promise<R> =>
      cb({ getRepository: (entity: unknown) => repoRegistry.get(entity) }),
  };

  @Module({
    imports: [
      JwtModule.register({ secret: typedConfig.auth.accessSecret }),
    ],
    controllers: [
      PublicBillingCatalogController,
      BillingController,
      WebhooksController,
      MediaGenerationController,
      SeoContentController,
      CompetitorController,
      WorkspaceSocialAccountsController,
      SocialOAuthCallbackController,
      AdsUploadController,
    ],
    providers: [
      { provide: ConfigService, useValue: mockConfigService },
      { provide: getDataSourceToken(), useValue: mockDataSource },
      { provide: RedisService, useValue: mockRedisService },
      { provide: QueueManagerService, useValue: mockQueueManager },
      { provide: 'PinoLogger', useValue: mockPinoLogger },
      ...Array.from(repoRegistry.entries()).map(([entity, repo]) => ({
        provide: getRepositoryToken(entity as any),
        useValue: repo,
      })),
      // Replace Logger dependency cleanly across services constructed via Nest
      {
        provide: RealtimeBusService,
        useFactory: () => new RealtimeBusService(mockRedisService as any, mockPinoLogger as any, mockConfigService as any),
      },
      {
        provide: ProviderRegistryService,
        useFactory: () => {
          const registry = new ProviderRegistryService(
            providerRepo as any,
            settingRepo as any,
            mockRedisService as any,
            mockPinoLogger as any,
            mockConfigService as any,
          );
          registry.registerAdapter(new NanoBananaAdapter());
          registry.registerAdapter(new FluxAdapter());
          registry.registerAdapter(new FalAiAdapter());
          registry.registerAdapter(new ShotstackAdapter(mockConfigService as any));
          registry.registerAdapter(new HeyGenAdapter());
          registry.registerAdapter(new CreatifyAdapter());
          return registry;
        },
      },
      {
        provide: ProviderRouterService,
        useFactory: (registry: ProviderRegistryService) =>
          new ProviderRouterService(
            registry,
            mockRedisService as any,
            flagRepo as any,
            providerRepo as any,
            mockPinoLogger as any,
            mockConfigService as any,
          ),
        inject: [ProviderRegistryService],
      },
      StorageService,
      StripeClientService,
      GenerationQuotaService,
      {
        provide: BillingService,
        useFactory: (stripeClient: StripeClientService, quota: GenerationQuotaService) =>
          new BillingService(
            mockDataSource as any,
            orgRepo as any,
            planRepo as any,
            subRepo as any,
            paymentRepo as any,
            usageRepo as any,
            adminSettingRepo as any,
            flagRepo as any,
            stripeClient,
            quota,
            mockQueueManager as any,
            mockPinoLogger as any,
            mockConfigService as any,
          ),
        inject: [StripeClientService, GenerationQuotaService],
      },
      {
        provide: WebhooksService,
        useFactory: (
          stripeClient: StripeClientService,
          quota: GenerationQuotaService,
          bus: RealtimeBusService,
        ) =>
          new WebhooksService(
            webhookRepo as any,
            orgRepo as any,
            planRepo as any,
            subRepo as any,
            paymentRepo as any,
            providerRepo as any,
            settingRepo as any,
            videoRepo as any,
            renderRepo as any,
            ugcRepo as any,
            variantRepo as any,
            stripeClient,
            quota,
            mockQueueManager as any,
            bus,
            mockPinoLogger as any,
            mockConfigService as any,
          ),
        inject: [StripeClientService, GenerationQuotaService, RealtimeBusService],
      },
      MediaGenerationService,
      {
        provide: LibrarySharesService,
        useValue: {},
      },
      {
        provide: SeoContentService,
        useFactory: (
          quota: GenerationQuotaService,
          registry: ProviderRegistryService,
          bus: RealtimeBusService,
        ) =>
          new SeoContentService(
            seoRepo as any,
            brandKitRepo as any,
            jobRepo as any,
            quota,
            registry,
            bus,
            mockPinoLogger as any,
            mockConfigService as any,
          ),
        inject: [GenerationQuotaService, ProviderRegistryService, RealtimeBusService],
      },
      CompetitorService,
      {
        provide: SocialPublishingService,
        useFactory: (bus: RealtimeBusService) =>
          new SocialPublishingService(
            socialAccountRepo as any,
            adCampaignRepo as any,
            libraryRepo as any,
            projectRepo as any,
            bus,
            mockPinoLogger as any,
            mockConfigService as any,
          ),
        inject: [RealtimeBusService],
      },
      JwtAuthGuard,
      RateLimitGuard,
      OrgAccessGuard,
      SystemRolesGuard,
      { provide: APP_GUARD, useClass: JwtAuthGuard },
      { provide: APP_GUARD, useClass: RateLimitGuard },
      {
        provide: APP_FILTER,
        useFactory: () => new GlobalExceptionFilter(mockPinoLogger as any),
      },
    ],
  })
  class E2ETestModule implements NestModule {
    configure(consumer: MiddlewareConsumer): void {
      consumer.apply(RequestIdMiddleware).forRoutes('*');
    }
  }

  // Provide design:paramtypes metadata when running directly via tsx/esbuild
  const defineParams = (target: any, params: any[]) => {
    if (!Reflect.getMetadata('design:paramtypes', target)) {
      Reflect.defineMetadata('design:paramtypes', params, target);
    }
  };
  defineParams(StorageService, [ConfigService]);
  defineParams(StripeClientService, [ConfigService, 'PinoLogger']);
  defineParams(GenerationQuotaService, [
    getDataSourceToken(),
    getRepositoryToken(FeatureFlagEntity),
    ProviderRegistryService,
    QueueManagerService,
  ]);
  defineParams(MediaGenerationService, [
    getRepositoryToken(GenerationJobEntity),
    getRepositoryToken(GenerationVariantEntity),
    getRepositoryToken(RenderEntity),
    getRepositoryToken(UgcJobEntity),
    getRepositoryToken(AssetEntity),
    getRepositoryToken(BrandKitEntity),
    getRepositoryToken(ProductEntity),
    GenerationQuotaService,
    QueueManagerService,
    RealtimeBusService,
    StorageService,
  ]);
  defineParams(CompetitorService, [
    getRepositoryToken(TrackedCompetitorEntity),
    getRepositoryToken(CompetitorAdEntity),
    MediaGenerationService,
  ]);
  defineParams(JwtAuthGuard, [Reflector, JwtService, RedisService, ConfigService]);
  defineParams(RateLimitGuard, [Reflector, RedisService]);
  defineParams(OrgAccessGuard, [Reflector, getRepositoryToken(OrganizationMemberEntity)]);
  defineParams(SystemRolesGuard, [Reflector]);
  defineParams(PublicBillingCatalogController, [BillingService]);
  defineParams(BillingController, [BillingService]);
  defineParams(WebhooksController, [WebhooksService]);
  defineParams(MediaGenerationController, [MediaGenerationService, LibrarySharesService]);
  defineParams(SeoContentController, [SeoContentService]);
  defineParams(CompetitorController, [CompetitorService]);
  defineParams(WorkspaceSocialAccountsController, [SocialPublishingService]);
  defineParams(SocialOAuthCallbackController, [SocialPublishingService]);
  defineParams(AdsUploadController, [SocialPublishingService]);

  const defineMethodParams = (proto: any, method: string, params: any[]) => {
    if (!Reflect.getMetadata('design:paramtypes', proto, method)) {
      Reflect.defineMetadata('design:paramtypes', params, proto, method);
    }
  };
  defineMethodParams(SeoContentController.prototype, 'generatePost', [String, Object, GenerateSeoPostDto]);
  defineMethodParams(SeoContentController.prototype, 'updatePost', [String, String, Object, UpdateSeoPostDto]);
  defineMethodParams(CompetitorController.prototype, 'addCompetitor', [String, Object, CreateCompetitorDto]);
  defineMethodParams(CompetitorController.prototype, 'createAd', [String, Object, CreateCompetitorAdDto]);
  defineMethodParams(CompetitorController.prototype, 'toggleSavedAd', [String, String, Object, ToggleSavedAdDto]);
  defineMethodParams(CompetitorController.prototype, 'remixAd', [String, String, Object, RemixCompetitorAdDto, Object]);
  defineMethodParams(WorkspaceSocialAccountsController.prototype, 'startOAuth', [String, Object, StartSocialOAuthDto, Object]);
  defineMethodParams(AdsUploadController.prototype, 'createCampaign', [String, Object, CreateAdCampaignDto]);
  defineMethodParams(AdsUploadController.prototype, 'updateCampaign', [String, String, Object, UpdateAdCampaignDto]);
  defineMethodParams(AdsUploadController.prototype, 'updateCampaignStatus', [String, String, Object, UpdateCampaignStatusDto]);
  defineMethodParams(MediaGenerationController.prototype, 'presignAssetUpload', [String, Object, PresignAssetUploadDto]);

  let app: Awaited<ReturnType<typeof NestFactory.create>> | undefined;
  let busSub: { unsubscribe: () => void } | undefined;

  try {
    app = await NestFactory.create(E2ETestModule, {
      logger: ['error', 'warn'],
      rawBody: true,
    });
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );

    await app.listen(0, '127.0.0.1');
    const appAddr = app.getHttpServer().address();
    assert(appAddr && typeof appAddr === 'object');
    const baseUrl = `http://127.0.0.1:${appAddr.port}`;

    const realtimeEvents: RealtimeJobEvent[] = [];
    busSub = app.get(RealtimeBusService).observeAll().subscribe((evt) => {
      realtimeEvents.push(evt);
    });

    const jwtService = app.get(JwtService);
    const accessToken = await jwtService.signAsync({
      sub: userId,
      email: 'founder@adcrex.test',
      fullName: 'E2E Founder',
      systemRole: 'user',
      sid: 'e2e-session-1',
      type: 'access',
    });
    const authHeaders = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    };
    // --- A. ProviderRouter + Live Adapter HTTP Sandbox Tests ---
    const router = app.get(ProviderRouterService);

    // 1) Image failover: Nano Banana (HTTP 500) -> Flux sandbox (HTTP 200 Ready)
    const imageRes = await router.executeWithFailover('image', { allowFallback: true }, (adapter, ctx) =>
      adapter.generateImage!(ctx, {
        prompt: 'Minimalist serum bottle on sunlit marble',
        mode: 'text_to_image',
        aspectRatio: '1:1',
        width: 1024,
        height: 1024,
        count: 1,
      }),
    );
    assert.equal(imageRes.providerUsed, 'flux');
    assert.equal(imageRes.fallbackUsed, true);
    assert.equal(imageRes.attempts.length, 2);
    assert.equal(imageRes.data.images[0]?.url, 'https://cdn.adcrex.test/flux-job-101.png');

    // 2) Video generation: Fal.ai submit + poll against HTTP sandbox
    const videoRes = await router.executeWithFailover('video', {}, async (adapter, ctx) => {
      const submitted = await adapter.generateVideo!(ctx, {
        prompt: 'Slow motion serum droplet',
        durationSec: 6,
        resolution: '1080p',
        aspectRatio: '9:16',
        withAudio: true,
      });
      return adapter.pollVideoStatus!(ctx, submitted.externalTaskId!, submitted.statusUrl);
    });
    assert.equal(videoRes.providerUsed, 'fal_ai');
    assert.equal(videoRes.data.status, 'completed');
    assert.equal(videoRes.data.videoUrl, 'https://cdn.adcrex.test/fal-req-202.mp4');

    // 3) Shotstack timeline render submit + poll against HTTP sandbox
    const renderRes = await router.executeWithFailover('render', {}, async (adapter, ctx) => {
      const submitted = await adapter.submitRender!(ctx, {
        timelineJson: { tracks: [] },
        resolution: '1080p',
        aspectRatio: '9:16',
        variantIndex: 0,
      });
      return adapter.pollRenderStatus!(ctx, submitted.externalRenderId);
    });
    assert.equal(renderRes.providerUsed, 'shotstack');
    assert.equal(renderRes.data.status, 'completed');
    assert.equal(renderRes.data.outputUrl, 'https://cdn.adcrex.test/ss-render-303.mp4');

    // 4) UGC failover: HeyGen (HTTP 503) -> Creatify sandbox (done)
    const ugcRes = await router.executeWithFailover('ugc', { allowFallback: true }, async (adapter, ctx) => {
      const submitted = await adapter.createUgcVideo!(ctx, {
        actorId: 'creator-1',
        actorName: 'Maya',
        scriptText: 'Three reasons I switched my morning skincare routine.',
        aspectRatio: '9:16',
        durationLabel: '15s',
        voiceStyle: 'Natural US',
        captionStyle: 'Bold Pop',
      });
      return adapter.pollUgcStatus!(ctx, submitted.externalJobId);
    });
    assert.equal(ugcRes.providerUsed, 'creatify');
    assert.equal(ugcRes.fallbackUsed, true);
    assert.equal(ugcRes.data.videoUrl, 'https://cdn.adcrex.test/creatify-404.mp4');

    // --- B. HTTP API & Security E2E Tests ---

    // 1) Public plans + request-id header; unauthorized check
    const plansRes = await fetch(`${baseUrl}/v1/billing/plans`);
    assert.equal(plansRes.status, 200);
    assert.ok(plansRes.headers.get('x-request-id'));
    const plansBody = (await plansRes.json()) as { plans: PricingPlanEntity[] };
    assert.equal(plansBody.plans.length, 1);

    const unauthRes = await fetch(`${baseUrl}/v1/workspaces/${orgId}/seo-posts`);
    assert.equal(unauthRes.status, 401);

    // 2) Signed Stripe top-up webhook + replay deduplication + unpaid checkout protection
    const stripe = new Stripe('sk_test_e2e_dummy');

    const unpaidStripePayload = JSON.stringify({
      id: 'evt_e2e_topup_unpaid_1',
      object: 'event',
      type: 'checkout.session.completed',
      created: Math.floor(Date.now() / 1000),
      data: {
        object: {
          id: 'cs_test_e2e_unpaid_1',
          mode: 'payment',
          payment_status: 'unpaid',
          customer: 'cus_e2e_123',
          amount_total: 4900,
          currency: 'usd',
          payment_intent: 'pi_test_e2e_unpaid_1',
          metadata: {
            type: 'credit_topup',
            organizationId: orgId,
            userId,
            credits: '500',
            packId: 'growth-500',
          },
        },
      },
    });
    const unpaidSig = stripe.webhooks.generateTestHeaderString({
      payload: unpaidStripePayload,
      secret: testStripeWebhookSecret,
    });
    const whUnpaid = await fetch(`${baseUrl}/v1/webhooks/stripe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': unpaidSig,
      },
      body: unpaidStripePayload,
    });
    assert.equal(whUnpaid.status, 201);
    assert.equal((await orgRepo.findOne({ where: { id: orgId } }))?.creditBalance, 100);

    const stripePayload = JSON.stringify({
      id: 'evt_e2e_topup_1',
      object: 'event',
      type: 'checkout.session.completed',
      created: Math.floor(Date.now() / 1000),
      data: {
        object: {
          id: 'cs_test_e2e_1',
          mode: 'payment',
          payment_status: 'paid',
          customer: 'cus_e2e_123',
          amount_total: 4900,
          currency: 'usd',
          payment_intent: 'pi_test_e2e_1',
          metadata: {
            type: 'credit_topup',
            organizationId: orgId,
            userId,
            credits: '500',
            packId: 'growth-500',
          },
        },
      },
    });
    const stripeSig = stripe.webhooks.generateTestHeaderString({
      payload: stripePayload,
      secret: testStripeWebhookSecret,
    });
    const wh1 = await fetch(`${baseUrl}/v1/webhooks/stripe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': stripeSig,
      },
      body: stripePayload,
    });
    assert.equal(wh1.status, 201);
    const wh1Body = (await wh1.json()) as { deduplicated: boolean };
    assert.equal(wh1Body.deduplicated, false);
    assert.equal((await orgRepo.findOne({ where: { id: orgId } }))?.creditBalance, 600);

    // Replay same Stripe webhook -> deduplicated, credits remain 600
    const wh2 = await fetch(`${baseUrl}/v1/webhooks/stripe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': stripeSig,
      },
      body: stripePayload,
    });
    assert.equal(wh2.status, 201);
    assert.equal(((await wh2.json()) as { deduplicated: boolean }).deduplicated, true);
    assert.equal((await orgRepo.findOne({ where: { id: orgId } }))?.creditBalance, 600);

    // Updating billing profile creates an incomplete subscription row; plan change must be rejected
    const profileRes = await fetch(`${baseUrl}/v1/workspaces/${orgId}/billing/profile`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ billingEmail: 'founder@adcrex.test' }),
    });
    assert.equal(profileRes.status, 200);
    const profileSub = (await profileRes.json()) as SubscriptionEntity;
    assert.equal(profileSub.status, 'incomplete');
    assert.equal(profileSub.autoRenew, false);

    const unpaidUpgradeRes = await fetch(
      `${baseUrl}/v1/workspaces/${orgId}/billing/subscription/change-plan`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ planSlug: 'starter', billingCycle: 'annual', prorate: true }),
      },
    );
    assert.equal(unpaidUpgradeRes.status, 400);
    assert.equal((await orgRepo.findOne({ where: { id: orgId } }))?.creditBalance, 600);

    // 3) Signed Shotstack provider webhook + fail-closed secret / signature / URL / replay checks
    const unconfiguredWhRes = await fetch(`${baseUrl}/v1/webhooks/providers/heygen`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ video_id: 'hg-unconfigured', status: 'completed' }),
    });
    assert.equal(unconfiguredWhRes.status, 503);

    const ssRaw = JSON.stringify({
      id: 'ss-wh-1',
      status: 'done',
      url: 'https://cdn.adcrex.test/final.mp4',
    });
    const badSsWhRes = await fetch(`${baseUrl}/v1/webhooks/providers/shotstack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-shotstack-signature': 'deadbeef',
      },
      body: ssRaw,
    });
    assert.equal(badSsWhRes.status, 401);

    const evilUrlRaw = JSON.stringify({
      id: 'ss-wh-evil-url',
      status: 'done',
      url: 'https://169.254.169.254/latest/meta-data',
    });
    const evilUrlSig = createHmac('sha256', testShotstackWebhookSecret)
      .update(evilUrlRaw)
      .digest('hex');
    const evilUrlRes = await fetch(`${baseUrl}/v1/webhooks/providers/shotstack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-shotstack-signature': evilUrlSig,
      },
      body: evilUrlRaw,
    });
    assert.equal(evilUrlRes.status, 400);

    const ssSig = createHmac('sha256', testShotstackWebhookSecret).update(ssRaw).digest('hex');
    const ssWhRes = await fetch(`${baseUrl}/v1/webhooks/providers/shotstack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-shotstack-signature': ssSig,
      },
      body: ssRaw,
    });
    assert.equal(ssWhRes.status, 201);

    const ssWhReplay = await fetch(`${baseUrl}/v1/webhooks/providers/shotstack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-shotstack-signature': ssSig,
      },
      body: ssRaw,
    });
    assert.equal(ssWhReplay.status, 201);
    assert.equal(((await ssWhReplay.json()) as { deduplicated: boolean }).deduplicated, true);

    // 4) SeoContentModule E2E (calls Gemini sandbox, deducts 3 credits, edits post)
    const seoCreateRes = await fetch(`${baseUrl}/v1/workspaces/${orgId}/seo-posts/generate`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        targetKeyword: 'ugc performance ads',
        brandKitId,
        tone: 'Editorial',
      }),
    });
    assert.equal(seoCreateRes.status, 201);
    const seoBody = (await seoCreateRes.json()) as { post: SeoBlogPostEntity };
    assert.equal(seoBody.post.title, 'UGC Performance Playbook for 2026 Growth Teams');
    assert.ok(seoBody.post.wordCount > 10);
    assert.equal((await orgRepo.findOne({ where: { id: orgId } }))?.creditBalance, 597);

    const seoPatchRes = await fetch(`${baseUrl}/v1/workspaces/${orgId}/seo-posts/${seoBody.post.id}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({
        status: 'published',
        contentMarkdown: '# Published Guide\n\nUpdated conversion copy with five extra words.',
      }),
    });
    assert.equal(seoPatchRes.status, 200);
    const seoPatched = (await seoPatchRes.json()) as SeoBlogPostEntity;
    assert.equal(seoPatched.status, 'published');
    assert.equal(seoPatched.wordCount, 9);

    // 5) CompetitorModule + SSRF protection + 4-variant remix orchestration
    const ssrfReject = await fetch(`${baseUrl}/v1/workspaces/${orgId}/competitors`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Metadata Leak Co',
        domain: 'http://169.254.169.254/latest/meta-data',
      }),
    });
    assert.equal(ssrfReject.status, 400);

    const compRes = await fetch(`${baseUrl}/v1/workspaces/${orgId}/competitors`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Glow Labs',
        domain: 'glowlabs.example.com',
        primaryTag: 'UGC',
      }),
    });
    assert.equal(compRes.status, 201);
    const competitor = (await compRes.json()) as TrackedCompetitorEntity;

    const compAdRes = await fetch(`${baseUrl}/v1/workspaces/${orgId}/competitors/ads`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        competitorId: competitor.id,
        competitorName: 'Glow Labs',
        platform: 'Meta',
        formatLabel: 'UGC Hook',
        title: '3-Second Morning Routine',
        daysActive: 14,
        hook: 'Stop layering five serums when one bottle does the work.',
      }),
    });
    assert.equal(compAdRes.status, 201);
    const compAd = (await compAdRes.json()) as CompetitorAdEntity;

    const saveAdRes = await fetch(
      `${baseUrl}/v1/workspaces/${orgId}/competitors/ads/${compAd.id}/save`,
      {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isSaved: true }),
      },
    );
    assert.equal(saveAdRes.status, 200);
    assert.equal(((await saveAdRes.json()) as CompetitorAdEntity).isSaved, true);

    const remixRes = await fetch(
      `${baseUrl}/v1/workspaces/${orgId}/competitors/ads/${compAd.id}/remix`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ mode: 'image', brandKitId, launchVariants: true }),
      },
    );
    assert.equal(remixRes.status, 201);
    const remixBody = (await remixRes.json()) as {
      orchestration: { job: GenerationJobEntity; variants: GenerationVariantEntity[] };
    };
    assert.equal(remixBody.orchestration.variants.length, 4);

    // 6) SocialPublishingModule E2E: CSRF OAuth state binding, token masking & Campaign publishing
    const oauthStartRes = await fetch(
      `${baseUrl}/v1/workspaces/${orgId}/social-accounts/oauth/start`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ platform: 'meta' }),
      },
    );
    assert.equal(oauthStartRes.status, 201);
    const oauthStartBody = (await oauthStartRes.json()) as { url: string; redirectUri: string };
    const authorizeUrl = new URL(oauthStartBody.url);
    const stateParam = authorizeUrl.searchParams.get('state')!;
    assert.equal(
      oauthStartBody.redirectUri,
      'https://api.adcrex.test/v1/social-accounts/oauth/callback',
    );
    const setCookieHeader = oauthStartRes.headers.get('set-cookie') || '';
    assert.ok(setCookieHeader.includes('adcrex_social_oauth_nonce='));
    assert.ok(!setCookieHeader.includes('Partitioned'));

    // Mismatched cookie fails CSRF validation (and consumes single-use state)
    const badCbRes = await fetch(
      `${baseUrl}/v1/social-accounts/oauth/callback?code=auth-code-1&state=${encodeURIComponent(stateParam)}`,
      { headers: { Cookie: 'adcrex_social_oauth_nonce=wrong_nonce' } },
    );
    assert.equal(badCbRes.status, 400);

    // Start fresh OAuth session and complete token exchange against local HTTP OAuth sandbox
    const oauthStart2 = await fetch(
      `${baseUrl}/v1/workspaces/${orgId}/social-accounts/oauth/start`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ platform: 'meta' }),
      },
    );
    const start2Body = (await oauthStart2.json()) as { url: string };
    const state2 = new URL(start2Body.url).searchParams.get('state')!;
    const cookie2 = (oauthStart2.headers.get('set-cookie') || '').split(';')[0];
    const nonce2 = decodeURIComponent(cookie2.split('=')[1]);

    const socialService = app.get(SocialPublishingService);
    const callbackResult = await socialService.completeOAuthCallback({
      code: 'valid-code-999',
      state: state2,
      cookieNonce: nonce2,
      tokenEndpointOverride: `${sandboxBase}/oauth/token`,
    });
    assert.equal(callbackResult.ok, true);
    assert.equal(callbackResult.account?.platform, 'meta');
    assert.equal(callbackResult.account?.accountName, 'AdCrex Growth Business Manager');

    // Verify encrypted token stored in DB, yet masked from GET /social-accounts
    const storedAccount = await socialAccountRepo.findOne({
      where: { organizationId: orgId, platform: 'meta' },
    });
    assert.ok(storedAccount?.accessTokenEnc);
    assert.ok(!storedAccount.accessTokenEnc.includes('meta-sandbox-token-xyz-999'));

    const listAccountsRes = await fetch(`${baseUrl}/v1/workspaces/${orgId}/social-accounts`, {
      headers: authHeaders,
    });
    assert.equal(listAccountsRes.status, 200);
    const safeAccounts = (await listAccountsRes.json()) as Array<Record<string, unknown>>;
    assert.equal(safeAccounts.length, 1);
    assert.equal(safeAccounts[0].accessTokenEnc, undefined);
    assert.equal(safeAccounts[0].hasToken, true);

    // Create & publish Ad Campaign referencing connected Meta account
    const createCampRes = await fetch(
      `${baseUrl}/v1/workspaces/${orgId}/ads-upload/campaigns`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          campaignName: 'Q4 Launch Retargeting',
          socialAccountId: storedAccount.id,
          objective: 'conversions',
          dailyBudgetCents: 12000,
        }),
      },
    );
    assert.equal(createCampRes.status, 201);
    const draftCamp = (await createCampRes.json()) as AdCampaignEntity;

    const pubCampRes = await fetch(
      `${baseUrl}/v1/workspaces/${orgId}/ads-upload/campaigns/${draftCamp.id}/publish`,
      {
        method: 'POST',
        headers: authHeaders,
      },
    );
    assert.equal(pubCampRes.status, 201);
    const activeCamp = (await pubCampRes.json()) as AdCampaignEntity;
    assert.equal(activeCamp.status, 'active');
    assert.ok(activeCamp.externalCampaignId?.startsWith('cmp_meta_'));

    // 7) Upload hardening: reject spoofed extension (.html with image/png) + RateLimit 429 check
    const spoofedPresignRes = await fetch(`${baseUrl}/v1/workspaces/${orgId}/assets/presign`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        assetType: 'image',
        filename: 'evil-payload.html',
        mimeType: 'image/png',
        byteSize: 2048,
      }),
    });
    assert.equal(spoofedPresignRes.status, 400);

    // Trigger @RateLimit({ limit: 15, windowSec: 60, keyPrefix: 'ads:publish' }) -> 16th call gets 429
    let rateLimitedResponse: Response | null = null;
    for (let i = 0; i < 16; i += 1) {
      const resp = await fetch(
        `${baseUrl}/v1/workspaces/${orgId}/ads-upload/campaigns/${draftCamp.id}/publish`,
        { method: 'POST', headers: authHeaders },
      );
      if (resp.status === 429) {
        rateLimitedResponse = resp;
        break;
      }
    }
    assert.ok(rateLimitedResponse, 'Expected RateLimitGuard to return HTTP 429');
    assert.ok(rateLimitedResponse.headers.get('retry-after'));

    // 8) Cancel-and-refund hardening: cancel removes queued jobs, refunds once, rejects duplicate cancel & delayed webhook
    const orgBeforeCancel = await orgRepo.findOne({ where: { id: orgId } });
    const balanceBeforeOrch = orgBeforeCancel!.creditBalance;
    const orchCancelRes = await fetch(
      `${baseUrl}/v1/workspaces/${orgId}/generation-jobs/orchestrate-4-variants`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          mode: 'render',
          briefPrompt: 'Spring Serum Drop 4x Variants',
          brandKitId,
          aspectRatio: '9:16',
        }),
      },
    );
    assert.equal(orchCancelRes.status, 201);
    const orchCancelBody = (await orchCancelRes.json()) as {
      job: GenerationJobEntity;
      variants: GenerationVariantEntity[];
    };
    const cancelledJobId = orchCancelBody.job.id;
    assert.ok(
      enqueuedJobs.some((j) => j.payload?.generationJobId === cancelledJobId),
      'Expected orchestrated render jobs to be queued before cancel',
    );

    const cancelRes = await fetch(
      `${baseUrl}/v1/workspaces/${orgId}/generation-jobs/${cancelledJobId}/cancel`,
      { method: 'POST', headers: authHeaders },
    );
    assert.equal(cancelRes.status, 201);
    const cancelBody = (await cancelRes.json()) as GenerationJobEntity;
    assert.equal(cancelBody.status, 'cancelled');
    assert.equal(cancelBody.creditsCharged, 0);

    const orgAfterCancel = await orgRepo.findOne({ where: { id: orgId } });
    assert.equal(orgAfterCancel!.creditBalance, balanceBeforeOrch);
    assert.equal(
      enqueuedJobs.filter((j) => j.payload?.generationJobId === cancelledJobId).length,
      0,
      'Expected queued BullMQ jobs for cancelled generation to be removed',
    );

    const secondCancelRes = await fetch(
      `${baseUrl}/v1/workspaces/${orgId}/generation-jobs/${cancelledJobId}/cancel`,
      { method: 'POST', headers: authHeaders },
    );
    assert.equal(secondCancelRes.status, 400);

    const shotstackRenderForCancelled = await renderRepo.findOne({
      where: { generationJobId: cancelledJobId },
    });
    if (shotstackRenderForCancelled) {
      shotstackRenderForCancelled.externalRenderId = 'ss-cancelled-render-999';
      await renderRepo.save(shotstackRenderForCancelled);
    }
    const delayedRenderPayload = JSON.stringify({
      id: 'ss-cancelled-render-999',
      event_id: 'evt_shotstack_delayed_cancel_1',
      status: 'completed',
      url: 'https://cdn.shotstack.test/renders/free-output.mp4',
    });
    const delayedSig = createHmac('sha256', testShotstackWebhookSecret)
      .update(delayedRenderPayload)
      .digest('hex');
    const delayedWhRes = await fetch(`${baseUrl}/v1/webhooks/providers/shotstack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-shotstack-signature': delayedSig,
        'x-webhook-timestamp': String(Math.floor(Date.now() / 1000)),
      },
      body: delayedRenderPayload,
    });
    assert.equal(delayedWhRes.status, 201);
    const delayedWhBody = (await delayedWhRes.json()) as { matched?: boolean };
    assert.equal(delayedWhBody.matched, false);
    const cancelledJobAfterWh = await jobRepo.findOne({ where: { id: cancelledJobId } });
    assert.equal(cancelledJobAfterWh?.status, 'cancelled');

    // Confirm realtime progress events were emitted across SEO, Remix, and Campaign publishing
    assert.ok(realtimeEvents.some((e) => e.currentStage === 'completed'));
    assert.ok(realtimeEvents.some((e) => e.currentStage === 'campaign_published'));
    assert.ok(sandboxHits.size >= 8);
  } finally {
    dnsStub.mock.restore();
    process.env.NODE_ENV = prevNodeEnv;
    busSub?.unsubscribe();
    if (app) {
      await app.close();
    }
    await new Promise<void>((resolve) => sandboxServer.close(() => resolve()));
  }
});

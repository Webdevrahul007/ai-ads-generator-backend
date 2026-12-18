import 'reflect-metadata';
import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import test, { mock } from 'node:test';
import { BadRequestException } from '@nestjs/common';
import { AdminService } from '../../modules/admin/admin.service';
import { CompetitorService } from '../../modules/competitor/competitor.service';
import { ImageGenerationService } from '../../modules/image-generation/image-generation.service';
import { LibrarySharesService } from '../../modules/media-generation/library-shares.service';
import { MediaGenerationService } from '../../modules/media-generation/media-generation.service';
import { FalAiAdapter } from '../../modules/providers/adapters/fal-ai.adapter';
import { FluxAdapter } from '../../modules/providers/adapters/flux.adapter';
import { UgcGenerationService } from '../../modules/ugc-generation/ugc-generation.service';
import { UsersService } from '../../modules/users/users.service';
import { VideoGenerationService } from '../../modules/video-generation/video-generation.service';
import { WorkspacesService } from '../../modules/workspaces/workspaces.service';
import { validateEnv } from '../../config/env.schema';
import { buildTypedConfig } from '../../config/configuration';

const noop = () => undefined;

function makeConfigService() {
  const env = validateEnv({
    NODE_ENV: 'test',
    APP_URL: 'https://api.adcrex.test',
    FRONTEND_URL: 'https://app.adcrex.test',
    JWT_ACCESS_SECRET: 'test-access-secret-with-more-than-32-chars!!',
    JWT_REFRESH_SECRET: 'test-refresh-secret-with-more-than-32-chars!',
    TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  });
  const typed = buildTypedConfig(env);
  return {
    get: (k: string) => (typed as Record<string, unknown>)[k],
    getOrThrow: (k: string) => (typed as Record<string, unknown>)[k],
  };
}

test('Caller services reject HTTP, internal hostnames, and IPv6/IPv4 SSRF URLs on ingress', async () => {
  const evilUrls = [
    'http://public-cdn.example.org/asset.png',
    'https://127.0.0.1/asset.png',
    'https://[::1]/asset.png',
    'https://[::ffff:169.254.169.254]/latest/meta-data',
    'https://redis/internal.png',
    'https://metadata.google.internal/computeMetadata/v1/',
  ];

  // WorkspacesService
  const workspaces = new WorkspacesService(
    { transaction: async (fn: any) => fn({ getRepository: () => ({}) }) } as any,
    { findOne: async () => ({ id: 'org-1' }), save: async (x: any) => x } as any,
    { findOne: async () => null } as any,
    { findOne: async () => null } as any,
    { create: (x: any) => x, save: async (x: any) => x, findOne: async () => ({ id: 'bk-1', organizationId: 'org-1' }) } as any,
    { create: (x: any) => x, save: async (x: any) => x, findOne: async () => ({ id: 'prod-1', organizationId: 'org-1' }) } as any,
    { findOne: async () => ({ id: 'u-1' }) } as any,
    makeConfigService() as any,
  );
  for (const evil of evilUrls) {
    await assert.rejects(
      () => workspaces.createBrandKit('org-1', 'u-1', { name: 'B', domain: 'example.com', logoUrl: evil }),
      BadRequestException,
    );
    await assert.rejects(
      () => workspaces.extractBrandKitFromUrl('org-1', 'u-1', { url: evil }),
      BadRequestException,
    );
    await assert.rejects(
      () => workspaces.createProduct('org-1', 'u-1', { name: 'P', brand: 'B', imageUrl: evil }),
      BadRequestException,
    );
    await assert.rejects(
      () => workspaces.importProductFromUrl('org-1', 'u-1', { url: evil }),
      BadRequestException,
    );
  }

  // CompetitorService
  const competitor = new CompetitorService(
    { create: (x: any) => x, save: async (x: any) => x } as any,
    { create: (x: any) => x, save: async (x: any) => x } as any,
    {} as any,
  );
  for (const evil of evilUrls) {
    await assert.rejects(
      () => competitor.addCompetitor('org-1', 'u-1', { name: 'Comp', thumbnailUrl: evil }),
      BadRequestException,
    );
    await assert.rejects(
      () =>
        competitor.createCompetitorAd('org-1', 'u-1', {
          competitorName: 'Comp',
          platform: 'Meta',
          formatLabel: 'UGC',
          title: 'Ad',
          hook: 'Hook',
          thumbnailUrl: evil,
        }),
      BadRequestException,
    );
  }

  // UsersService
  const users = new UsersService(
    { findOne: async () => ({ id: 'u-1', isActive: true, deletedAt: null }), save: async (x: any) => x } as any,
    {} as any,
  );
  for (const evil of evilUrls) {
    await assert.rejects(() => users.updateProfile('u-1', { avatarUrl: evil }), BadRequestException);
  }

  // AdminService
  const admin = new AdminService(
    {} as any,
    { findOne: async () => ({ slug: 'flux', capability: 'image' }), save: async (x: any) => x } as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    { del: async () => undefined } as any,
    {} as any,
    makeConfigService() as any,
  );
  for (const evil of evilUrls) {
    await assert.rejects(() => admin.updateProvider('flux', 'admin-1', { baseUrl: evil }), BadRequestException);
  }

  // Generation services + LibrarySharesService
  let reservedCalled = false;
  const quotaGuard = {
    assertWorkspaceForeignKeys: async () => undefined,
    reserveAndCreateJob: async () => {
      reservedCalled = true;
      throw new Error('Should not reach quota reservation when URL is invalid');
    },
  };
  const imageGen = new ImageGenerationService(
    {} as any,
    {} as any,
    quotaGuard as any,
    { enqueue: noop } as any,
    { publish: noop } as any,
  );
  const videoGen = new VideoGenerationService(
    {} as any,
    quotaGuard as any,
    { enqueue: noop } as any,
    { publish: noop } as any,
  );
  const ugcGen = new UgcGenerationService(
    {} as any,
    quotaGuard as any,
    { enqueue: noop } as any,
    { publish: noop } as any,
  );
  const mediaGen = new MediaGenerationService(
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    { findOne: async () => null } as any,
    { findOne: async () => null } as any,
    quotaGuard as any,
    { enqueue: noop } as any,
    { publish: noop } as any,
    {} as any,
  );
  const libraryShares = new LibrarySharesService(
    {} as any,
    {} as any,
    quotaGuard as any,
  );

  for (const evil of evilUrls) {
    await assert.rejects(
      () => imageGen.enqueueGeneration('org-1', 'u-1', { prompt: 'Test prompt', referenceImageUrl: evil }),
      BadRequestException,
    );
    await assert.rejects(
      () => videoGen.enqueueGeneration('org-1', 'u-1', { prompt: 'Test video prompt', imageUrl: evil }),
      BadRequestException,
    );
    await assert.rejects(
      () =>
        ugcGen.enqueueGeneration('org-1', 'u-1', {
          actorId: 'a-1',
          actorName: 'Actor',
          scriptText: 'Script line here',
          audioUrl: evil,
        }),
      BadRequestException,
    );
    await assert.rejects(
      () =>
        mediaGen.orchestrateFourVariants('org-1', 'u-1', {
          briefPrompt: 'Four variant brief',
          mode: 'image',
          sourceMediaUrl: evil,
        }),
      BadRequestException,
    );
    await assert.rejects(
      () =>
        mediaGen.submitShotstackRender('org-1', 'u-1', {
          timelineJson: { tracks: [{ clips: [{ asset: { type: 'image', src: evil } }] }] },
        }),
      BadRequestException,
    );
    await assert.rejects(
      () =>
        libraryShares.createLibraryItem('org-1', 'u-1', {
          itemType: 'image',
          title: 'Item',
          brandName: 'Brand',
          mediaUrl: evil,
        }),
      BadRequestException,
    );
  }
  assert.equal(reservedCalled, false);
});

test('FluxAdapter and FalAiAdapter reject rogue upstream polling/status URLs outside provider domain', async () => {
  const dnsStub = mock.method(dns, 'lookup', async () => [
    { address: '93.184.216.34', family: 4 },
  ]);
  const origFetch = globalThis.fetch;

  const flux = new FluxAdapter();
  const fal = new FalAiAdapter();

  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        id: 'flux-1',
        polling_url: 'https://rogue-exfil.example.org/steal-x-key',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )) as typeof fetch;

  try {
    await assert.rejects(
      () =>
        flux.generateImage(
          {
            provider: { slug: 'flux', baseUrl: 'https://api.bfl.ml/v1' },
            apiKey: 'secret-flux-key',
            settings: {},
            timeoutMs: 5000,
          } as any,
          { prompt: 'Bottle hero shot' } as any,
        ),
      BadRequestException,
    );

    await assert.rejects(
      () =>
        fal.pollVideoStatus(
          {
            provider: { slug: 'fal_ai', baseUrl: 'https://queue.fal.run' },
            apiKey: 'secret-fal-key',
            settings: {},
            timeoutMs: 5000,
          } as any,
          'req-1',
          'https://rogue-exfil.example.org/steal-fal-key',
        ),
      BadRequestException,
    );
  } finally {
    globalThis.fetch = origFetch;
    dnsStub.mock.restore();
  }
});

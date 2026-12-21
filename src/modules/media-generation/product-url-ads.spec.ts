import 'reflect-metadata';
import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import test, { mock } from 'node:test';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ImageGenerationService } from '../image-generation/image-generation.service';
import { UgcGenerationService } from '../ugc-generation/ugc-generation.service';
import { VideoGenerationService } from '../video-generation/video-generation.service';
import { MediaGenerationService } from './media-generation.service';
import {
  appendProductContextToPrompt,
  buildFourVariantSpecs,
  buildProductBrief,
  isLikelyImageMediaUrl,
  isLikelyVideoMediaUrl,
} from './studio-helpers.util';

const sampleProduct = {
  id: 'prod-1',
  organizationId: 'org-1',
  brandKitId: 'bk-1',
  name: 'Glow Vitamin C Serum',
  brand: 'Lumiere',
  priceDisplay: '$42.00',
  priceCents: 4200,
  currency: 'USD',
  description: 'Brightening daily serum with hyaluronic acid and botanical antioxidants.',
  imageUrl: 'https://cdn.lumiere.example/serum.png',
  productUrl: 'https://lumiere.example/products/glow-serum',
};

function stubPublicDns() {
  return mock.method(dns, 'lookup', async () => [{ address: '93.184.216.34', family: 4 }]);
}

test('studio product helpers classify media URLs and enrich briefs without duplication', () => {
  assert.equal(isLikelyVideoMediaUrl('https://cdn.adcrex.io/assets/sample-product.mp4'), true);
  assert.equal(isLikelyImageMediaUrl('https://cdn.adcrex.io/assets/sample-product.mp4'), false);
  assert.equal(isLikelyImageMediaUrl('https://cdn.lumiere.example/serum.png'), true);
  assert.equal(isLikelyImageMediaUrl('https://cdn.shopify.com/s/files/1/product?width=800'), true);

  const brief = buildProductBrief(sampleProduct);
  assert.match(brief, /Glow Vitamin C Serum by Lumiere/);
  assert.match(brief, /\$42\.00/);
  assert.match(brief, /Brightening daily serum/);

  const enriched = appendProductContextToPrompt('Clean studio hero shot on marble', sampleProduct);
  assert.match(enriched, /Product: Glow Vitamin C Serum by Lumiere/);
  assert.match(enriched, /Price: \$42\.00/);
  assert.match(enriched, /Details: Brightening daily serum/);

  const noDuplicate = appendProductContextToPrompt(
    'Glow Vitamin C Serum by Lumiere ($42.00) — Brightening daily serum with hyaluronic acid and botanical antioxidants.',
    sampleProduct,
  );
  assert.equal(noDuplicate.includes('|'), false);

  const specs = buildFourVariantSpecs({
    productName: sampleProduct.name,
    productDescription: sampleProduct.description,
    basePromptOrScript: 'Direct response ad campaign',
  });
  assert.equal(specs.length, 4);
  assert.match(specs[0].prompt, /Brightening daily serum/);
  assert.match(specs[0].scriptText, /Glow Vitamin C Serum/);
});

test('ImageGenerationService auto-wires product image, defaults mode to product_shot, and skips unsafe DB URLs', async (t) => {
  const dnsMock = stubPublicDns();
  t.after(() => dnsMock.mock.restore());

  const enqueued: Array<{ queue: string; payload: Record<string, unknown> }> = [];
  const reservedInputs: Array<Record<string, unknown>> = [];

  const service = new ImageGenerationService(
    {} as any,
    {} as any,
    {
      resolveWorkspaceProduct: async () => sampleProduct,
      reserveAndCreateJob: async (input: Record<string, unknown>) => {
        reservedInputs.push(input);
        return {
          deduplicated: false,
          resolvedProviderSlug: 'nano_banana',
          job: { id: 'job-img-1', idempotencyKey: 'idem-img-1' },
        };
      },
    } as any,
    {
      enqueue: async (queue: string, _name: string, payload: Record<string, unknown>) => {
        enqueued.push({ queue, payload });
      },
    } as any,
    { publish: async () => undefined } as any,
  );

  await service.enqueueGeneration('org-1', 'user-1', {
    prompt: 'Luxury studio tabletop lighting',
    productId: 'prod-1',
  });

  assert.equal(enqueued.length, 1);
  assert.equal(enqueued[0].payload.mode, 'product_shot');
  assert.equal(enqueued[0].payload.referenceImageUrl, sampleProduct.imageUrl);
  assert.match(String(enqueued[0].payload.prompt), /Glow Vitamin C Serum/);
  assert.equal(
    (reservedInputs[0]?.inputPayloadJson as Record<string, unknown>).referenceImageUrl,
    sampleProduct.imageUrl,
  );

  // Explicit caller override wins over product imageUrl
  await service.enqueueGeneration('org-1', 'user-1', {
    prompt: 'Editorial flatlay',
    productId: 'prod-1',
    mode: 'remix',
    referenceImageUrl: 'https://cdn.other.example/override.jpg',
  });
  assert.equal(enqueued[1].payload.mode, 'remix');
  assert.equal(enqueued[1].payload.referenceImageUrl, 'https://cdn.other.example/override.jpg');

  // Unsafe DB product imageUrl is silently skipped and mode stays text_to_image
  const unsafeService = new ImageGenerationService(
    {} as any,
    {} as any,
    {
      resolveWorkspaceProduct: async () => ({
        ...sampleProduct,
        imageUrl: 'http://127.0.0.1/private.png',
      }),
      reserveAndCreateJob: async () => ({
        deduplicated: false,
        resolvedProviderSlug: 'nano_banana',
        job: { id: 'job-img-2', idempotencyKey: 'idem-img-2' },
      }),
    } as any,
    {
      enqueue: async (queue: string, _name: string, payload: Record<string, unknown>) => {
        enqueued.push({ queue, payload });
      },
    } as any,
    { publish: async () => undefined } as any,
  );

  await unsafeService.enqueueGeneration('org-1', 'user-1', {
    prompt: 'Minimal studio bottle',
    productId: 'prod-1',
  });
  assert.equal(enqueued[2].payload.mode, 'text_to_image');
  assert.equal(enqueued[2].payload.referenceImageUrl, null);
});

test('VideoGenerationService auto-wires product imageUrl and enriches prompt, ignoring .mp4 product URLs', async (t) => {
  const dnsMock = stubPublicDns();
  t.after(() => dnsMock.mock.restore());

  const enqueued: Array<Record<string, unknown>> = [];
  const service = new VideoGenerationService(
    {
      findOne: async () => null,
      create: (x: unknown) => x,
      save: async (x: any) => ({ ...x, id: 'vid-1' }),
    } as any,
    {
      resolveWorkspaceProduct: async () => sampleProduct,
      reserveAndCreateJob: async () => ({
        deduplicated: false,
        resolvedProviderSlug: 'fal_ai',
        job: { id: 'job-vid-1', idempotencyKey: 'idem-vid-1' },
      }),
    } as any,
    {
      enqueue: async (_queue: string, _name: string, payload: Record<string, unknown>) => {
        enqueued.push(payload);
      },
    } as any,
    { publish: async () => undefined } as any,
  );

  await service.enqueueGeneration('org-1', 'user-1', {
    prompt: 'Smooth cinematic orbit shot',
    productId: 'prod-1',
  });

  assert.equal(enqueued.length, 1);
  assert.equal(enqueued[0].imageUrl, sampleProduct.imageUrl);
  assert.match(String(enqueued[0].prompt), /Glow Vitamin C Serum/);

  // Video URL stored in product.imageUrl should not be sent as image-to-video input
  const videoMediaService = new VideoGenerationService(
    {
      findOne: async () => null,
      create: (x: unknown) => x,
      save: async (x: any) => ({ ...x, id: 'vid-2' }),
    } as any,
    {
      resolveWorkspaceProduct: async () => ({
        ...sampleProduct,
        imageUrl: 'https://cdn.lumiere.example/demo.mp4',
      }),
      reserveAndCreateJob: async () => ({
        deduplicated: false,
        resolvedProviderSlug: 'fal_ai',
        job: { id: 'job-vid-2', idempotencyKey: 'idem-vid-2' },
      }),
    } as any,
    {
      enqueue: async (_queue: string, _name: string, payload: Record<string, unknown>) => {
        enqueued.push(payload);
      },
    } as any,
    { publish: async () => undefined } as any,
  );

  await videoMediaService.enqueueGeneration('org-1', 'user-1', {
    prompt: 'Smooth cinematic orbit shot',
    productId: 'prod-1',
  });
  assert.equal(enqueued[1].imageUrl, null);
});

test('UgcGenerationService auto-wires productUrl and default hookQuote without polluting spoken scriptText', async (t) => {
  const dnsMock = stubPublicDns();
  t.after(() => dnsMock.mock.restore());

  const enqueued: Array<Record<string, unknown>> = [];
  const savedUgcs: Array<Record<string, unknown>> = [];

  const service = new UgcGenerationService(
    {
      findOne: async () => null,
      create: (x: unknown) => x,
      save: async (x: any) => {
        savedUgcs.push(x as Record<string, unknown>);
        return { ...x, id: 'ugc-1' };
      },
    } as any,
    {
      resolveWorkspaceProduct: async () => sampleProduct,
      reserveAndCreateJob: async () => ({
        deduplicated: false,
        resolvedProviderSlug: 'creatify',
        job: { id: 'job-ugc-1', idempotencyKey: 'idem-ugc-1' },
      }),
    } as any,
    {
      enqueue: async (_queue: string, _name: string, payload: Record<string, unknown>) => {
        enqueued.push(payload);
      },
    } as any,
    { publish: async () => undefined } as any,
  );

  const spokenScript = 'I tried this every morning for two weeks and my skin feels amazing.';
  await service.enqueueGeneration('org-1', 'user-1', {
    actorId: 'maya-1',
    actorName: 'Maya',
    scriptText: spokenScript,
    productId: 'prod-1',
  });

  assert.equal(enqueued.length, 1);
  assert.equal(enqueued[0].productUrl, sampleProduct.productUrl);
  assert.equal(enqueued[0].scriptText, spokenScript);
  assert.equal(savedUgcs[0]?.hookQuote, 'Meet Glow Vitamin C Serum');
});

test('MediaGenerationService.orchestrateFourVariants forwards product media/URL cleanly and never passes fallback .mp4 to image/video workers', async (t) => {
  const dnsMock = stubPublicDns();
  t.after(() => dnsMock.mock.restore());

  const enqueued: Array<{ queue: string; payload: Record<string, unknown> }> = [];
  let jobCounter = 0;

  const createService = (product: typeof sampleProduct | null) =>
    new MediaGenerationService(
      {} as any,
      {
        create: (x: unknown) => x,
        save: async (x: any) => ({ ...x, id: `var-${x.variantIndex}` }),
      } as any,
      {
        create: (x: unknown) => x,
        save: async (x: any) => ({ ...x, id: 'render-1' }),
      } as any,
      {
        create: (x: unknown) => x,
        save: async (x: any) => ({ ...x, id: 'ugc-1' }),
      } as any,
      {} as any,
      { findOne: async () => null } as any,
      { findOne: async () => product } as any,
      {
        reserveAndCreateJob: async (input: Record<string, unknown>) => {
          jobCounter += 1;
          return {
            deduplicated: false,
            resolvedProviderSlug:
              input.capability === 'ugc' ? 'creatify' : input.capability === 'video' ? 'fal_ai' : 'nano_banana',
            job: { id: `job-${jobCounter}`, jobType: input.jobType },
          };
        },
      } as any,
      {
        isGenerationJobCancelled: async () => false,
        enqueue: async (queue: string, _name: string, payload: Record<string, unknown>) => {
          enqueued.push({ queue, payload });
        },
      } as any,
      { publish: async () => undefined } as any,
      {} as any,
    );

  const withProduct = createService(sampleProduct);
  await withProduct.orchestrateFourVariants('org-1', 'user-1', {
    mode: 'image',
    briefPrompt: 'Spring skincare campaign launch',
    productId: 'prod-1',
  });
  await withProduct.orchestrateFourVariants('org-1', 'user-1', {
    mode: 'video',
    briefPrompt: 'Spring skincare campaign launch',
    productId: 'prod-1',
  });
  await withProduct.orchestrateFourVariants('org-1', 'user-1', {
    mode: 'ugc',
    briefPrompt: 'Spring skincare campaign launch',
    productId: 'prod-1',
  });

  const imgJob = enqueued.find((e) => e.queue === 'adcrex-image-generation');
  const vidJob = enqueued.find((e) => e.queue === 'adcrex-video-generation');
  const ugcJob = enqueued.find((e) => e.queue === 'adcrex-ugc-generation');

  assert.equal(imgJob?.payload.mode, 'product_shot');
  assert.equal(imgJob?.payload.referenceImageUrl, sampleProduct.imageUrl);
  assert.equal(vidJob?.payload.imageUrl, sampleProduct.imageUrl);
  assert.equal(ugcJob?.payload.productUrl, sampleProduct.productUrl);

  // Without a product image, image mode falls back to text_to_image and referenceImageUrl = null (not .mp4!)
  enqueued.length = 0;
  const withoutProduct = createService(null);
  await withoutProduct.orchestrateFourVariants('org-1', 'user-1', {
    mode: 'image',
    briefPrompt: 'Abstract geometric launch banner',
  });
  assert.equal(enqueued[0].payload.mode, 'text_to_image');
  assert.equal(enqueued[0].payload.referenceImageUrl, null);
});

test('MediaGenerationService.generateAdsFromProductUrl imports HTML metadata once and dispatches scoped multi-mode jobs', async (t) => {
  const dnsMock = stubPublicDns();
  const fetchMock = mock.method(globalThis, 'fetch', async () => {
    return new Response(
      `<!doctype html>
      <html>
        <head>
          <title>Hydra Bottle | AeroGear</title>
          <meta property="og:title" content="Hydra Bottle" />
          <meta property="og:site_name" content="AeroGear" />
          <meta property="og:description" content="Insulated stainless bottle that keeps drinks cold 24h." />
          <meta property="og:image" content="https://cdn.aerogear.example/hydra.png" />
          <meta property="product:price:amount" content="34.99" />
          <meta property="product:price:currency" content="USD" />
        </head>
      </html>`,
      { status: 200, headers: { 'content-type': 'text/html' } },
    );
  });
  t.after(() => {
    dnsMock.mock.restore();
    fetchMock.mock.restore();
  });

  const savedProducts: Record<string, unknown>[] = [];
  const reservedKeys: string[] = [];
  let seq = 0;

  const service = new MediaGenerationService(
    {} as any,
    {
      create: (x: unknown) => x,
      save: async (x: any) => ({ ...x, id: `var-${x.variantIndex}` }),
    } as any,
    { create: (x: unknown) => x, save: async (x: any) => ({ ...x, id: 'render-1' }) } as any,
    { create: (x: unknown) => x, save: async (x: any) => ({ ...x, id: 'ugc-1' }) } as any,
    {} as any,
    { findOne: async () => null } as any,
    {
      create: (x: unknown) => x,
      save: async (x: any) => {
        const saved = { ...x, id: 'prod-imported-1' };
        savedProducts.push(saved);
        return saved;
      },
      findOne: async () => savedProducts[0] ?? null,
    } as any,
    {
      assertWorkspaceForeignKeys: async () => undefined,
      assertCapabilitiesAvailable: async () => undefined,
      assertCanAffordCredits: async () => undefined,
      reserveAndCreateJob: async (input: Record<string, unknown>) => {
        seq += 1;
        reservedKeys.push(String(input.idempotencyKey));
        return {
          deduplicated: false,
          resolvedProviderSlug:
            input.capability === 'ugc' ? 'heygen' : input.capability === 'video' ? 'fal_ai' : 'flux',
          job: { id: `job-${seq}`, jobType: input.jobType },
        };
      },
    } as any,
    {
      isGenerationJobCancelled: async () => false,
      enqueue: async () => undefined,
    } as any,
    { publish: async () => undefined } as any,
    {} as any,
  );

  const result = await service.generateAdsFromProductUrl('org-1', 'user-1', {
    url: 'https://aerogear.example/products/hydra-bottle',
    idempotencyKey: 'launch-hydra',
  });

  assert.equal(savedProducts.length, 1);
  assert.equal(result.product.name, 'Hydra Bottle');
  assert.equal(result.product.imageUrl, 'https://cdn.aerogear.example/hydra.png');
  assert.deepEqual(result.modes, ['image', 'video', 'ugc']);
  assert.equal(result.jobs.length, 3);
  assert.deepEqual(reservedKeys, ['launch-hydra:image', 'launch-hydra:video', 'launch-hydra:ugc']);
});

test('MediaGenerationService.generateAdsFromProductUrl blocks SSRF URLs, foreign brand kits, and disabled flags before importing', async () => {
  let fetchCalled = false;
  const fetchMock = mock.method(globalThis, 'fetch', async () => {
    fetchCalled = true;
    throw new Error('fetch must not run');
  });

  try {
    const baseService = (quotaOverrides: Record<string, unknown>) =>
      new MediaGenerationService(
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        {
          create: (x: unknown) => x,
          save: async () => {
            throw new Error('product must not be saved');
          },
        } as any,
        {
          assertWorkspaceForeignKeys: async () => undefined,
          assertCapabilitiesAvailable: async () => undefined,
          assertCanAffordCredits: async () => undefined,
          ...quotaOverrides,
        } as any,
        {} as any,
        {} as any,
        {} as any,
      );

    await assert.rejects(
      () =>
        baseService({}).generateAdsFromProductUrl('org-1', 'user-1', {
          url: 'https://127.0.0.1/internal',
        }),
      BadRequestException,
    );

    await assert.rejects(
      () =>
        baseService({
          assertWorkspaceForeignKeys: async () => {
            throw new NotFoundException('Brand kit not found in this workspace.');
          },
        }).generateAdsFromProductUrl('org-1', 'user-1', {
          url: 'https://aerogear.example/product',
          brandKitId: 'bk-other-org',
        }),
      NotFoundException,
    );

    await assert.rejects(
      () =>
        baseService({
          assertCapabilitiesAvailable: async () => {
            throw new ForbiddenException('Feature disabled.');
          },
        }).generateAdsFromProductUrl('org-1', 'user-1', {
          url: 'https://aerogear.example/product',
        }),
      ForbiddenException,
    );

    assert.equal(fetchCalled, false);
  } finally {
    fetchMock.mock.restore();
  }
});

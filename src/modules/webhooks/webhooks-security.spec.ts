import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import dns from 'node:dns/promises';
import test, { mock } from 'node:test';
import { encryptSecret } from '../../common/security/crypto.util';
import { buildTypedConfig } from '../../config/configuration';
import { validateEnv } from '../../config/env.schema';
import { WebhooksService } from './webhooks.service';

const TOKEN_ENC_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const PROVIDER_SECRET = 'shotstack_secret_super_strong_123';
const SHOPIFY_SECRET = 'shopify_webhook_secret_strong_456';

class SimpleRepo<T extends Record<string, any>> {
  private seq = 1;
  constructor(public rows: T[] = []) {}

  create(partial: Partial<T>): T {
    return {
      id: partial.id ?? `id-${this.seq++}`,
      createdAt: new Date(),
      updatedAt: new Date(),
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

  async find(opts?: { where?: Record<string, any> }): Promise<T[]> {
    if (!opts?.where) return [...this.rows];
    return this.rows.filter((r) => Object.entries(opts.where!).every(([k, v]) => r[k] === v));
  }

  async findOne(opts?: { where?: Record<string, any> | Array<Record<string, any>> }): Promise<T | null> {
    if (!opts?.where) return this.rows[0] ?? null;
    const clauses = Array.isArray(opts.where) ? opts.where : [opts.where];
    return (
      this.rows.find((r) =>
        clauses.some((clause) => Object.entries(clause).every(([k, v]) => r[k] === v)),
      ) ?? null
    );
  }

  async update(where: Record<string, any>, patch: Record<string, any>): Promise<void> {
    for (const row of this.rows) {
      if (Object.entries(where).every(([k, v]) => row[k] === v)) {
        Object.assign(row, patch);
      }
    }
  }
}

const silentLogger = {
  setContext: () => undefined,
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  debug: () => undefined,
};

function createWebhookHarness(options: { shopifySecret?: string; seedShotstackSecret?: boolean } = {}) {
  const env = validateEnv({
    NODE_ENV: 'test',
    APP_URL: 'https://api.adcrex.test',
    FRONTEND_URL: 'https://app.adcrex.test',
    JWT_ACCESS_SECRET: 'test-access-secret-with-more-than-32-chars!!',
    JWT_REFRESH_SECRET: 'test-refresh-secret-with-more-than-32-chars!',
    TOKEN_ENCRYPTION_KEY: TOKEN_ENC_KEY,
    SHOPIFY_WEBHOOK_SECRET: options.shopifySecret ?? '',
  });
  const typed = buildTypedConfig(env);
  const configService = {
    get: (k: string) => (typed as Record<string, unknown>)[k],
    getOrThrow: (k: string) => (typed as Record<string, unknown>)[k],
  };

  const webhookRepo = new SimpleRepo<any>([]);
  const orgRepo = new SimpleRepo<any>([
    {
      id: 'org-1',
      name: 'Glow Labs',
      shopifyDomain: 'glowlabs.myshopify.com',
      shopifyAccessTokenEnc: 'v1:encrypted-shopify-token',
    },
  ]);
  const planRepo = new SimpleRepo<any>([]);
  const subRepo = new SimpleRepo<any>([]);
  const paymentRepo = new SimpleRepo<any>([]);
  const providerRepo = new SimpleRepo<any>([
    { id: 'prov-ss', slug: 'shotstack' },
    { id: 'prov-hg', slug: 'heygen' },
  ]);
  const providerSettingRepo = new SimpleRepo<any>(
    options.seedShotstackSecret === false
      ? []
      : [
          {
            id: 'ps-1',
            providerId: 'prov-ss',
            settingKey: 'webhook_secret',
            encryptedValue: encryptSecret(PROVIDER_SECRET, TOKEN_ENC_KEY),
          },
        ],
  );
  const videoRepo = new SimpleRepo<any>([]);
  const renderRepo = new SimpleRepo<any>([
    {
      id: 'render-db-1',
      organizationId: 'org-1',
      generationJobId: 'job-1',
      externalRenderId: 'render-ext-1',
      status: 'rendering',
      outputUrl: null,
      thumbnailUrl: null,
    },
  ]);
  const ugcRepo = new SimpleRepo<any>([]);
  const variantRepo = new SimpleRepo<any>([]);

  const stripeClient = {
    isWebhookConfigured: () => false,
    getShopifyWebhookSecret: () => options.shopifySecret ?? '',
  };

  const service = new WebhooksService(
    webhookRepo as any,
    orgRepo as any,
    planRepo as any,
    subRepo as any,
    paymentRepo as any,
    providerRepo as any,
    providerSettingRepo as any,
    videoRepo as any,
    renderRepo as any,
    ugcRepo as any,
    variantRepo as any,
    stripeClient as any,
    { grantCreditsAtomic: async () => ({ newBalance: 0 }) } as any,
    { enqueue: async () => null, updateGenerationJobProgress: async () => undefined } as any,
    { publish: async () => undefined } as any,
    silentLogger as any,
    configService as any,
  );

  return { service, orgRepo, renderRepo, webhookRepo };
}

test('provider webhook fails closed when webhook_secret is missing', async () => {
  const h = createWebhookHarness({ seedShotstackSecret: false });
  const raw = Buffer.from(JSON.stringify({ id: 'render-ext-1', status: 'done' }), 'utf8');

  await assert.rejects(
    () => h.service.handleProviderWebhook('shotstack', raw, { id: 'render-ext-1', status: 'done' }, {}),
    /secret is not configured/i,
  );
});

test('provider webhook rejects missing/invalid HMAC signatures and stale timestamps', async () => {
  const h = createWebhookHarness();
  const payload = {
    event_id: 'evt-ss-1',
    render_id: 'render-ext-1',
    status: 'done',
    url: 'https://cdn.adcrex.test/render.mp4',
  };
  const raw = Buffer.from(JSON.stringify(payload), 'utf8');
  const validSig = createHmac('sha256', PROVIDER_SECRET).update(raw).digest('hex');

  await assert.rejects(
    () => h.service.handleProviderWebhook('shotstack', raw, payload, {}),
    /Invalid webhook signature/i,
  );
  await assert.rejects(
    () =>
      h.service.handleProviderWebhook('shotstack', raw, payload, {
        'x-shotstack-signature': 'deadbeef',
      }),
    /Invalid webhook signature/i,
  );

  const staleTs = String(Math.floor(Date.now() / 1000) - 600);
  await assert.rejects(
    () =>
      h.service.handleProviderWebhook('shotstack', raw, payload, {
        'x-shotstack-signature': validSig,
        'x-webhook-timestamp': staleTs,
      }),
    /Stale webhook timestamp/i,
  );
});

test('provider webhook blocks unsafe URLs (SSRF/XSS) before persisting and deduplicates replays', async () => {
  const origLookup = dns.lookup.bind(dns);
  const dnsStub = mock.method(dns, 'lookup', async (hostname: string, opts?: any) => {
    if (hostname === 'cdn.adcrex.test') {
      return [{ address: '93.184.216.34', family: 4 }];
    }
    return origLookup(hostname, opts);
  });

  try {
    const h = createWebhookHarness();

    const evilUrls = [
      'http://169.254.169.254/latest/meta-data',
      'https://127.0.0.1/internal.mp4',
      'https://[::1]/internal.mp4',
      'https://[::ffff:127.0.0.1]/internal.mp4',
      'https://redis/secret.mp4',
      'https://localhost/secret.mp4',
      'http://cdn.adcrex.test/insecure.mp4',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
    ];

    for (let i = 0; i < evilUrls.length; i += 1) {
      const payload = {
        event_id: `evt-evil-${i}`,
        render_id: 'render-ext-1',
        status: 'done',
        url: evilUrls[i],
      };
      const raw = Buffer.from(JSON.stringify(payload), 'utf8');
      const sig = createHmac('sha256', PROVIDER_SECRET).update(raw).digest('hex');

      await assert.rejects(
        () =>
          h.service.handleProviderWebhook('shotstack', raw, payload, {
            'x-shotstack-signature': sig,
          }),
      );
    }

    // Render record must remain untouched after rejected unsafe URL payloads
    assert.equal((await h.renderRepo.findOne({ where: { id: 'render-db-1' } }))!.outputUrl, null);

    // Payload without explicit event_id uses deterministic body digest for replay deduplication
    const validPayload = {
      render_id: 'render-ext-1',
      status: 'done',
      url: 'https://cdn.adcrex.test/safe-output.mp4',
      thumbnail_url: 'https://cdn.adcrex.test/safe-thumb.jpg',
    };
    const validRaw = Buffer.from(JSON.stringify(validPayload), 'utf8');
    const validSig = createHmac('sha256', PROVIDER_SECRET).update(validRaw).digest('hex');

    const first = await h.service.handleProviderWebhook('shotstack', validRaw, validPayload, {
      'x-shotstack-signature': validSig,
    });
    assert.equal(first.deduplicated, false);
    assert.equal(first.matched, true);
    assert.equal(
      (await h.renderRepo.findOne({ where: { id: 'render-db-1' } }))!.outputUrl,
      'https://cdn.adcrex.test/safe-output.mp4',
    );

    const replay = await h.service.handleProviderWebhook('shotstack', validRaw, validPayload, {
      'x-shotstack-signature': validSig,
    });
    assert.equal(replay.deduplicated, true);
  } finally {
    dnsStub.mock.restore();
  }
});

test('shopify webhook fails closed without secret, validates HMAC/domain/timestamp, and deduplicates replays', async () => {
  // 1) Missing secret fails closed
  const noSecretHarness = createWebhookHarness({ shopifySecret: '' });
  const rawUninstall = Buffer.from(JSON.stringify({ id: 123 }), 'utf8');
  await assert.rejects(
    () =>
      noSecretHarness.service.handleShopifyWebhook(
        rawUninstall,
        { id: 123 },
        {
          'x-shopify-topic': 'app/uninstalled',
          'x-shopify-shop-domain': 'glowlabs.myshopify.com',
        },
      ),
    /secret is not configured/i,
  );
  assert.ok(
    (await noSecretHarness.orgRepo.findOne({ where: { id: 'org-1' } }))!.shopifyAccessTokenEnc,
  );

  // 2) Configured secret enforces HMAC, domain, timestamp, and replay deduplication
  const h = createWebhookHarness({ shopifySecret: SHOPIFY_SECRET });
  const validHmac = createHmac('sha256', SHOPIFY_SECRET).update(rawUninstall).digest('base64');

  await assert.rejects(
    () =>
      h.service.handleShopifyWebhook(
        rawUninstall,
        { id: 123 },
        {
          'x-shopify-hmac-sha256': 'invalid',
          'x-shopify-topic': 'app/uninstalled',
          'x-shopify-shop-domain': 'glowlabs.myshopify.com',
        },
      ),
    /Invalid Shopify webhook HMAC/i,
  );

  await assert.rejects(
    () =>
      h.service.handleShopifyWebhook(
        rawUninstall,
        { id: 123 },
        {
          'x-shopify-hmac-sha256': validHmac,
          'x-shopify-topic': 'app/uninstalled',
          'x-shopify-shop-domain': 'localhost',
        },
      ),
    /Invalid Shopify shop domain/i,
  );

  const first = await h.service.handleShopifyWebhook(
    rawUninstall,
    { id: 123 },
    {
      'x-shopify-hmac-sha256': validHmac,
      'x-shopify-topic': 'app/uninstalled',
      'x-shopify-shop-domain': 'glowlabs.myshopify.com',
      'x-shopify-triggered-at': new Date().toISOString(),
    },
  );
  assert.equal(first.deduplicated, false);
  assert.equal(
    (await h.orgRepo.findOne({ where: { id: 'org-1' } }))!.shopifyAccessTokenEnc,
    null,
  );

  const replay = await h.service.handleShopifyWebhook(
    rawUninstall,
    { id: 123 },
    {
      'x-shopify-hmac-sha256': validHmac,
      'x-shopify-topic': 'app/uninstalled',
      'x-shopify-shop-domain': 'glowlabs.myshopify.com',
    },
  );
  assert.equal(replay.deduplicated, true);
});

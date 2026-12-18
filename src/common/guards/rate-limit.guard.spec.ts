import 'reflect-metadata';
import { HttpException, HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import assert from 'node:assert/strict';
import test from 'node:test';
import { AdminController } from '../../modules/admin/admin.controller';
import { AuthController, extractClientMeta } from '../../modules/auth/auth.controller';
import {
  BillingController,
  PublicBillingCatalogController,
} from '../../modules/billing/billing.controller';
import { CompetitorController } from '../../modules/competitor/competitor.controller';
import {
  HealthController,
  RootStatusController,
} from '../../modules/health/health.controller';
import {
  MediaGenerationController,
  PublicSharesViewerController,
} from '../../modules/media-generation/media-generation.controller';
import { SocialOAuthCallbackController } from '../../modules/social-publishing/social-publishing.controller';
import { UsersController } from '../../modules/users/users.controller';
import { WebhooksController } from '../../modules/webhooks/webhooks.controller';
import { WorkspacesController } from '../../modules/workspaces/workspaces.controller';
import {
  DEFAULT_RATE_LIMIT,
  extractClientIp,
  normalizeClientIp,
  RATE_LIMIT_INCR_LUA,
  RATE_LIMIT_KEY,
  RateLimit,
  RateLimitGuard,
  type RateLimitOptions,
  SkipRateLimit,
} from './rate-limit.guard';

class DummyController {
  unannotated() {
    return 'ok';
  }

  @SkipRateLimit()
  exempt() {
    return 'ok';
  }

  @RateLimit({ limit: 2, windowSec: 60, keyPrefix: 'test:ip', scope: 'ip' })
  ipScoped() {
    return 'ok';
  }

  @RateLimit({ limit: 2, windowSec: 60, keyPrefix: 'test:failclosed', scope: 'ip', failClosed: true })
  failClosedRoute() {
    return 'ok';
  }
}

function makeExecContext(
  handler: (...args: any[]) => any,
  reqOverrides: Record<string, any> = {},
) {
  const headers: Record<string, string> = {};
  const req = {
    method: 'POST',
    path: '/v1/test',
    ip: '203.0.113.10',
    headers: {},
    socket: { remoteAddress: '203.0.113.10' },
    ...reqOverrides,
  };
  const res = {
    setHeader: (name: string, value: string) => {
      headers[name.toLowerCase()] = value;
    },
  };
  const context = {
    getHandler: () => handler,
    getClass: () => DummyController,
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => res,
    }),
  } as any;
  return { context, headers };
}

test('Issue #11: RateLimitGuard enforces DEFAULT_RATE_LIMIT on unannotated routes and honors @SkipRateLimit', async () => {
  const reflector = new Reflector();
  const guard = new RateLimitGuard(reflector, { client: { status: 'wait' } } as any);

  for (let i = 1; i <= DEFAULT_RATE_LIMIT.limit; i += 1) {
    const { context, headers } = makeExecContext(DummyController.prototype.unannotated, {
      user: { id: 'actor-1' },
    });
    const allowed = await guard.canActivate(context);
    assert.equal(allowed, true);
    assert.equal(headers['x-ratelimit-limit'], String(DEFAULT_RATE_LIMIT.limit));
    assert.equal(headers['x-ratelimit-remaining'], String(DEFAULT_RATE_LIMIT.limit - i));
    assert.ok(Number(headers['x-ratelimit-reset']) >= Math.floor(Date.now() / 1000));
  }

  const { context: blockedCtx, headers: blockedHeaders } = makeExecContext(
    DummyController.prototype.unannotated,
    { user: { id: 'actor-1' } },
  );
  await assert.rejects(
    () => guard.canActivate(blockedCtx),
    (err: unknown) =>
      err instanceof HttpException && err.getStatus() === HttpStatus.TOO_MANY_REQUESTS,
  );
  assert.ok(Number(blockedHeaders['retry-after']) >= 1);

  for (let i = 0; i < 5; i += 1) {
    const { context: skipCtx, headers: skipHeaders } = makeExecContext(
      DummyController.prototype.exempt,
      { user: { id: 'actor-1' } },
    );
    const allowed = await guard.canActivate(skipCtx);
    assert.equal(allowed, true);
    assert.equal(skipHeaders['x-ratelimit-limit'], undefined);
  }
});

test('Issue #11: RateLimitGuard executes atomic Redis Lua script and repairs missing TTL on fallback incr', async () => {
  const reflector = new Reflector();
  const evalCalls: Array<{ script: string; numkeys: number; key: string; window: string }> = [];
  const luaGuard = new RateLimitGuard(reflector, {
    client: {
      status: 'ready',
      eval: async (script: string, numkeys: number, key: string, window: string) => {
        evalCalls.push({ script, numkeys, key, window });
        return [1, 45];
      },
    },
  } as any);

  const { context, headers } = makeExecContext(DummyController.prototype.ipScoped, {
    ip: '198.51.100.7',
  });
  await luaGuard.canActivate(context);
  assert.equal(evalCalls.length, 1);
  assert.equal(evalCalls[0].script, RATE_LIMIT_INCR_LUA);
  assert.equal(evalCalls[0].numkeys, 1);
  assert.equal(evalCalls[0].key, 'rl:test:ip:ip:198.51.100.7');
  assert.equal(evalCalls[0].window, '60');
  assert.equal(headers['x-ratelimit-remaining'], '1');

  // Legacy client mock without eval() returns ttl === -1 (orphaned key) -> guard must repair expire()
  let expireCalledWith: [string, number] | null = null;
  const legacyGuard = new RateLimitGuard(reflector, {
    client: {
      status: 'ready',
      incr: async () => 5,
      ttl: async () => -1,
      expire: async (key: string, sec: number) => {
        expireCalledWith = [key, sec];
        return 1;
      },
    },
  } as any);

  const { context: legacyCtx } = makeExecContext(DummyController.prototype.ipScoped, {
    ip: '198.51.100.8',
  });
  await assert.rejects(
    () => legacyGuard.canActivate(legacyCtx),
    (err: unknown) =>
      err instanceof HttpException && err.getStatus() === HttpStatus.TOO_MANY_REQUESTS,
  );
  assert.deepEqual(expireCalledWith, ['rl:test:ip:ip:198.51.100.8', 60]);
});

test('Issue #11: Client IP normalization prevents ::ffff: bypass and ignores spoofable X-Forwarded-For', async () => {
  assert.equal(normalizeClientIp('::ffff:203.0.113.5'), '203.0.113.5');
  assert.equal(normalizeClientIp('FE80::1%eth0'), 'fe80::1');
  assert.equal(normalizeClientIp('[::1]'), '::1');

  const spoofedReq = {
    ip: '::ffff:198.51.100.44',
    headers: {
      'user-agent': 'AdCrexTest/1.0',
      'x-forwarded-for': '127.0.0.1, 1.2.3.4',
    },
    socket: { remoteAddress: '::ffff:10.0.0.1' },
  } as any;

  assert.equal(extractClientIp(spoofedReq), '198.51.100.44');
  assert.deepEqual(extractClientMeta(spoofedReq), {
    userAgent: 'AdCrexTest/1.0',
    ipAddress: '198.51.100.44',
  });

  // IPv4 and IPv4-mapped IPv6 share one rate-limit bucket, ignoring spoofed X-Forwarded-For
  const guard = new RateLimitGuard(new Reflector(), { client: { status: 'wait' } } as any);
  await guard.canActivate(
    makeExecContext(DummyController.prototype.ipScoped, {
      ip: '198.51.100.44',
      headers: { 'x-forwarded-for': '9.9.9.9' },
    }).context,
  );
  await guard.canActivate(
    makeExecContext(DummyController.prototype.ipScoped, {
      ip: '::ffff:198.51.100.44',
      headers: { 'x-forwarded-for': '8.8.8.8' },
    }).context,
  );
  await assert.rejects(
    () =>
      guard.canActivate(
        makeExecContext(DummyController.prototype.ipScoped, {
          ip: '::ffff:198.51.100.44',
          headers: { 'x-forwarded-for': '7.7.7.7' },
        }).context,
      ),
    (err: unknown) =>
      err instanceof HttpException && err.getStatus() === HttpStatus.TOO_MANY_REQUESTS,
  );
});

test('Issue #11: Fallback bucket flood eviction preserves throttled high-count buckets', async () => {
  const reflector = new Reflector();
  const guard = new RateLimitGuard(reflector, { client: { status: 'wait' } } as any);

  // Exhaust limit for attacker IP (count hits 3)
  for (let i = 0; i < 2; i += 1) {
    await guard.canActivate(
      makeExecContext(DummyController.prototype.ipScoped, { ip: '203.0.113.99' }).context,
    );
  }
  await assert.rejects(
    () =>
      guard.canActivate(
        makeExecContext(DummyController.prototype.ipScoped, { ip: '203.0.113.99' }).context,
      ),
    (err: unknown) =>
      err instanceof HttpException && err.getStatus() === HttpStatus.TOO_MANY_REQUESTS,
  );

  // Flood 10,050 distinct low-count IPs to trigger MAX_FALLBACK_BUCKETS pruning
  for (let i = 0; i < 10_050; i += 1) {
    const a = (i >> 8) & 255;
    const b = i & 255;
    await guard.canActivate(
      makeExecContext(DummyController.prototype.ipScoped, { ip: `192.0.${a}.${b}` }).context,
    );
  }

  // Throttled IP bucket must still be present and blocked
  await assert.rejects(
    () =>
      guard.canActivate(
        makeExecContext(DummyController.prototype.ipScoped, { ip: '203.0.113.99' }).context,
      ),
    (err: unknown) =>
      err instanceof HttpException && err.getStatus() === HttpStatus.TOO_MANY_REQUESTS,
  );
});

test('Issue #11: failClosed routes fail with 503 in production when Redis is unavailable', async () => {
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const guard = new RateLimitGuard(new Reflector(), { client: { status: 'reconnecting' } } as any);
    await assert.rejects(
      () =>
        guard.canActivate(
          makeExecContext(DummyController.prototype.failClosedRoute, { ip: '203.0.113.1' }).context,
        ),
      (err: unknown) =>
        err instanceof HttpException && err.getStatus() === HttpStatus.SERVICE_UNAVAILABLE,
    );
  } finally {
    process.env.NODE_ENV = prevEnv;
  }
});

test('Issue #11: Sensitive, scraping, billing, webhook, and health endpoints declare @RateLimit metadata', () => {
  const reflector = new Reflector();
  const expectLimit = (handler: (...args: any[]) => any, label: string, expectedScope?: string) => {
    const meta = reflector.get<RateLimitOptions | undefined>(RATE_LIMIT_KEY, handler);
    assert.ok(meta, `Expected @RateLimit on ${label}`);
    assert.ok(meta.limit > 0 && meta.windowSec > 0, `Invalid rate limit values on ${label}`);
    if (expectedScope) {
      assert.equal(meta.scope, expectedScope, `Expected scope '${expectedScope}' on ${label}`);
    }
  };

  expectLimit(AuthController.prototype.login, 'AuthController.login', 'ip');
  expectLimit(AuthController.prototype.register, 'AuthController.register', 'ip');
  expectLimit(AuthController.prototype.forgotPassword, 'AuthController.forgotPassword', 'ip');
  expectLimit(AuthController.prototype.resetPassword, 'AuthController.resetPassword', 'ip');
  expectLimit(UsersController.prototype.changePassword, 'UsersController.changePassword');
  expectLimit(UsersController.prototype.updateMe, 'UsersController.updateMe');
  expectLimit(UsersController.prototype.unlinkOAuthIdentity, 'UsersController.unlinkOAuthIdentity');
  expectLimit(WorkspacesController.prototype.createWorkspace, 'WorkspacesController.createWorkspace');
  expectLimit(WorkspacesController.prototype.addMember, 'WorkspacesController.addMember');
  expectLimit(WorkspacesController.prototype.extractBrandKit, 'WorkspacesController.extractBrandKit');
  expectLimit(WorkspacesController.prototype.importProductUrl, 'WorkspacesController.importProductUrl');
  expectLimit(WorkspacesController.prototype.connectShopify, 'WorkspacesController.connectShopify');
  expectLimit(WorkspacesController.prototype.syncShopifyProducts, 'WorkspacesController.syncShopifyProducts');
  expectLimit(PublicBillingCatalogController.prototype.getPricingCatalog, 'PublicBillingCatalogController.getPricingCatalog', 'ip');
  expectLimit(BillingController.prototype.createSubscriptionCheckout, 'BillingController.createSubscriptionCheckout');
  expectLimit(BillingController.prototype.createTopupCheckout, 'BillingController.createTopupCheckout');
  expectLimit(BillingController.prototype.createPortalSession, 'BillingController.createPortalSession');
  expectLimit(BillingController.prototype.changePlan, 'BillingController.changePlan');
  expectLimit(BillingController.prototype.cancelSubscription, 'BillingController.cancelSubscription');
  expectLimit(BillingController.prototype.resumeSubscription, 'BillingController.resumeSubscription');
  expectLimit(BillingController.prototype.syncPaygMeter, 'BillingController.syncPaygMeter');
  expectLimit(BillingController.prototype.downloadInvoicePdf, 'BillingController.downloadInvoicePdf');
  expectLimit(MediaGenerationController.prototype.cancelGenerationJob, 'MediaGenerationController.cancelGenerationJob');
  expectLimit(MediaGenerationController.prototype.duplicateLibraryItem, 'MediaGenerationController.duplicateLibraryItem');
  expectLimit(MediaGenerationController.prototype.createShare, 'MediaGenerationController.createShare');
  expectLimit(PublicSharesViewerController.prototype.viewShare, 'PublicSharesViewerController.viewShare', 'ip');
  expectLimit(PublicSharesViewerController.prototype.verifyProtectedShare, 'PublicSharesViewerController.verifyProtectedShare', 'ip');
  expectLimit(CompetitorController.prototype.createAd, 'CompetitorController.createAd');
  expectLimit(CompetitorController.prototype.syncCompetitor, 'CompetitorController.syncCompetitor');
  expectLimit(AdminController.prototype.bootstrapFirstAdmin, 'AdminController.bootstrapFirstAdmin', 'global');
  expectLimit(AdminController.prototype.resetProviderCircuit, 'AdminController.resetProviderCircuit');
  expectLimit(AdminController.prototype.replayDeadLetterRecord, 'AdminController.replayDeadLetterRecord');
  expectLimit(WebhooksController.prototype.handleStripeWebhook, 'WebhooksController.handleStripeWebhook', 'ip');
  expectLimit(WebhooksController.prototype.handleProviderWebhook, 'WebhooksController.handleProviderWebhook', 'ip');
  expectLimit(WebhooksController.prototype.handleShopifyWebhook, 'WebhooksController.handleShopifyWebhook', 'ip');
  expectLimit(RootStatusController.prototype.getRoot, 'RootStatusController.getRoot', 'ip');
  expectLimit(HealthController.prototype.check, 'HealthController.check', 'ip');
  expectLimit(SocialOAuthCallbackController.prototype.handleCallback, 'SocialOAuthCallbackController.handleCallback', 'ip');
});

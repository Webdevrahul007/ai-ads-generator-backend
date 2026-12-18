import { HttpException, HttpStatus } from '@nestjs/common';
import assert from 'node:assert/strict';
import test from 'node:test';
import { HealthController } from '../../modules/health/health.controller';
import { parseProviderJsonResponse, ProviderExecutionError } from '../../modules/providers/provider-error.util';
import { GlobalExceptionFilter } from '../filters/global-exception.filter';
import {
  LOG_REDACT_PATHS,
  redactTextSecrets,
  redactUrlQuery,
  sanitizeUpstreamErrorMessage,
} from './log-redaction.util';

test('Issue #12: HealthController omits DB/Redis errors, latency, uptime, and S3 bucket/region details', async () => {
  const sendCalls: Array<{ status: number; body: Record<string, any> }> = [];
  const makeRes = () =>
    ({
      status: (code: number) => ({
        json: (body: Record<string, any>) => {
          sendCalls.push({ status: code, body });
        },
      }),
    }) as any;

  const unhealthyController = new HealthController(
    {
      isInitialized: true,
      query: async () => {
        throw new Error('connect ECONNREFUSED 10.20.30.40:3306 db_prod');
      },
    } as any,
    {
      ping: async () => ({
        ok: false,
        error: 'Redis AUTH failed on internal-redis.corp:6379',
      }),
    } as any,
    {
      getStorageSummary: () => ({
        provider: 'r2',
        bucket: 'adcrex-private-prod-assets',
        region: 'wnam',
        endpointConfigured: true,
        cdnConfigured: true,
      }),
    } as any,
  );

  await unhealthyController.check(makeRes());
  assert.equal(sendCalls.length, 1);
  assert.equal(sendCalls[0].status, HttpStatus.SERVICE_UNAVAILABLE);
  const unhealthySerialized = JSON.stringify(sendCalls[0].body);
  assert.equal(sendCalls[0].body.status, 'degraded');
  assert.equal(sendCalls[0].body.uptimeSec, undefined);
  assert.deepEqual(sendCalls[0].body.services, {
    mysql: { ok: false },
    redis: { ok: false },
    storage: { ok: true, provider: 'r2' },
  });
  assert.ok(!unhealthySerialized.includes('ECONNREFUSED'));
  assert.ok(!unhealthySerialized.includes('internal-redis.corp'));
  assert.ok(!unhealthySerialized.includes('adcrex-private-prod-assets'));
  assert.ok(!unhealthySerialized.includes('wnam'));

  const healthyController = new HealthController(
    {
      isInitialized: true,
      query: async () => [{ 1: 1 }],
    } as any,
    {
      ping: async () => ({ ok: true, latencyMs: 3 }),
    } as any,
    {
      getStorageSummary: () => ({
        provider: 's3',
        bucket: 'secret-bucket',
        region: 'us-east-1',
        endpointConfigured: false,
        cdnConfigured: true,
      }),
    } as any,
  );

  await healthyController.check(makeRes());
  assert.equal(sendCalls[1].status, HttpStatus.OK);
  assert.deepEqual(sendCalls[1].body.services, {
    mysql: { ok: true },
    redis: { ok: true },
    storage: { ok: true, provider: 's3' },
  });
});

test('Issue #12: LOG_REDACT_PATHS covers secret headers, webhook signatures, and auth body fields', () => {
  for (const requiredPath of [
    'req.headers["x-bootstrap-secret"]',
    'req.headers["x-share-password"]',
    'req.headers["x-shopify-access-token"]',
    'req.headers["x-shopify-hmac-sha256"]',
    'req.headers["stripe-signature"]',
    'req.headers["x-webhook-secret"]',
    'req.headers["x-webhook-signature"]',
    'req.body.currentPassword',
    'req.body.bootstrapSecret',
    'req.body.shopifyAccessToken',
    'req.body.code',
  ]) {
    assert.ok(LOG_REDACT_PATHS.includes(requiredPath), `Missing redact path: ${requiredPath}`);
  }
});

test('Issue #12: redactUrlQuery and redactTextSecrets mask OAuth query codes and embedded credentials', () => {
  const sanitizedUrl = redactUrlQuery(
    '/v1/social-accounts/oauth/callback?code=oauth-secret-123&state=nonce-abc&platform=meta',
  );
  assert.equal(
    sanitizedUrl,
    '/v1/social-accounts/oauth/callback?code=[REDACTED]&state=[REDACTED]&platform=meta',
  );

  const sanitizedText = redactTextSecrets(
    'Failed calling https://user:topsecret@api.example.com/v1?token=tok123 with Bearer jwt.header.payload and sk_live_abcdef123456',
  );
  assert.ok(!sanitizedText.includes('topsecret'));
  assert.ok(!sanitizedText.includes('tok123'));
  assert.ok(!sanitizedText.includes('jwt.header.payload'));
  assert.ok(!sanitizedText.includes('sk_live_abcdef123456'));
});

test('Issue #12: parseProviderJsonResponse blocks raw HTML error dumps and scrubs secrets', async () => {
  const htmlRes = new Response('<html><body>Internal nginx trace at 10.0.0.5:8080</body></html>', {
    status: 502,
    headers: { 'content-type': 'text/html' },
  });
  await assert.rejects(
    () => parseProviderJsonResponse(htmlRes, 'flux'),
    (err: unknown) => {
      assert.ok(err instanceof ProviderExecutionError);
      assert.ok(!err.message.includes('<html>'));
      assert.ok(!err.message.includes('10.0.0.5'));
      assert.match(err.message, /Upstream provider request failed/);
      return true;
    },
  );

  const jsonSecretRes = new Response(
    JSON.stringify({
      error: {
        message: 'Unauthorized for key shpat_1234567890abcdef at https://cdn.example/a?X-Amz-Signature=sig999',
      },
    }),
    { status: 401, headers: { 'content-type': 'application/json' } },
  );
  await assert.rejects(
    () => parseProviderJsonResponse(jsonSecretRes, 'shopify'),
    (err: unknown) => {
      assert.ok(err instanceof ProviderExecutionError);
      assert.ok(!err.message.includes('shpat_1234567890abcdef'));
      assert.ok(!err.message.includes('sig999'));
      return true;
    },
  );

  assert.equal(sanitizeUpstreamErrorMessage('Quota exceeded'), 'Quota exceeded');
});

test('Issue #12: GlobalExceptionFilter masks query secrets in path/logs and omits stack traces in production', () => {
  const loggedErrors: any[] = [];
  const loggedWarns: any[] = [];
  const mockLogger = {
    setContext: () => undefined,
    error: (obj: any, msg: string) => loggedErrors.push({ obj, msg }),
    warn: (obj: any, msg: string) => loggedWarns.push({ obj, msg }),
  };

  const filter = new GlobalExceptionFilter(mockLogger as any);
  const responses: Array<{ status: number; body: Record<string, any> }> = [];
  const makeHost = (url: string) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          id: 'req-12',
          method: 'GET',
          url,
        }),
        getResponse: () => ({
          status: (status: number) => ({
            json: (body: Record<string, any>) => responses.push({ status, body }),
          }),
        }),
      }),
    }) as any;

  filter.catch(
    new HttpException('Bad Bearer abcdef123456', HttpStatus.BAD_REQUEST),
    makeHost('/v1/auth/sso?code=secretcode&ok=1'),
  );
  assert.equal(responses[0].body.path, '/v1/auth/sso?code=[REDACTED]&ok=1');
  assert.equal(responses[0].body.message, 'Bad Bearer [REDACTED]');
  assert.equal(loggedWarns[0].obj.path, '/v1/auth/sso?code=[REDACTED]&ok=1');

  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    filter.catch(
      new Error('DB crash using sk_live_prodsecret999'),
      makeHost('/v1/test?token=toksecret'),
    );
    assert.equal(responses[1].status, 500);
    assert.equal(responses[1].body.message, 'Internal server error');
    assert.equal(loggedErrors[0].obj.err.stack, undefined);
    assert.ok(!loggedErrors[0].obj.err.message.includes('sk_live_prodsecret999'));
    assert.equal(loggedErrors[0].obj.path, '/v1/test?token=[REDACTED]');
  } finally {
    process.env.NODE_ENV = prevEnv;
  }
});

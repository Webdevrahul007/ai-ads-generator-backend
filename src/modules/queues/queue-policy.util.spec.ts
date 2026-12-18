import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBullJobId,
  computeNextRetryDate,
  normalizeBullPrefix,
  redactSensitivePayload,
  scopeQueueIdempotencyKey,
  shouldRouteToDeadLetter,
} from './queue-policy.util';

test('normalizeBullPrefix strips trailing colons for BullMQ compatibility', () => {
  assert.equal(normalizeBullPrefix('adcrex:dev:'), 'adcrex:dev:bull');
  assert.equal(normalizeBullPrefix(undefined), 'adcrex:bull');
});

test('buildBullJobId removes colons and special characters', () => {
  const jobId = buildBullJobId('adcrex-image-generation', 'org:123:key/abc');
  assert.equal(jobId.includes(':'), false);
  assert.equal(jobId, 'adcrex-image-generation__org_123_key_abc');
});

test('scopeQueueIdempotencyKey and buildBullJobId isolate identical keys across organizations and cap at 120 chars', () => {
  assert.equal(scopeQueueIdempotencyKey('org-a', 'shared-key'), 'org-a:shared-key');
  assert.equal(scopeQueueIdempotencyKey(undefined, 'shared-key'), 'platform:shared-key');

  const idA = buildBullJobId('adcrex-image-generation', 'shared-key', 'org-a');
  const idB = buildBullJobId('adcrex-image-generation', 'shared-key', 'org-b');
  assert.notEqual(idA, idB);
  assert.equal(idA, 'adcrex-image-generation__org-a__shared-key');
  assert.equal(idB, 'adcrex-image-generation__org-b__shared-key');

  const veryLongKey = 'k'.repeat(200);
  const boundedA = buildBullJobId('adcrex-shotstack-render', veryLongKey, '11111111-1111-4111-9111-111111111111');
  const boundedB = buildBullJobId('adcrex-shotstack-render', veryLongKey, '22222222-2222-4222-9222-222222222222');
  assert.ok(boundedA.length <= 120);
  assert.ok(boundedB.length <= 120);
  assert.notEqual(boundedA, boundedB);
});

test('shouldRouteToDeadLetter triggers at max attempts or on unrecoverable errors', () => {
  assert.equal(shouldRouteToDeadLetter(1, 3, false), false);
  assert.equal(shouldRouteToDeadLetter(2, 3, false), false);
  assert.equal(shouldRouteToDeadLetter(3, 3, false), true);
  assert.equal(shouldRouteToDeadLetter(1, 3, true), true);
});

test('computeNextRetryDate backs off exponentially capped at 15 minutes', () => {
  const now = 1_000_000;
  assert.equal(computeNextRetryDate(1, 3000, now).getTime(), now + 3000);
  assert.equal(computeNextRetryDate(2, 3000, now).getTime(), now + 6000);
  assert.equal(computeNextRetryDate(3, 3000, now).getTime(), now + 12000);
  assert.equal(computeNextRetryDate(20, 3000, now).getTime(), now + 15 * 60_000);
});

test('redactSensitivePayload masks api keys, tokens, and secrets recursively', () => {
  const redacted = redactSensitivePayload({
    prompt: 'Sneaker ad',
    apiKey: 'secret-123',
    nested: {
      accessToken: 'tok-999',
      safeField: 'hello',
    },
  }) as Record<string, unknown>;

  assert.equal(redacted.prompt, 'Sneaker ad');
  assert.equal(redacted.apiKey, '[REDACTED]');
  assert.deepEqual(redacted.nested, {
    accessToken: '[REDACTED]',
    safeField: 'hello',
  });
});

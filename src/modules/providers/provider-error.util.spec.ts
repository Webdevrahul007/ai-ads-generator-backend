import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyHttpStatus,
  classifyProviderError,
  parseProviderJsonResponse,
  ProviderExecutionError,
} from './provider-error.util';

test('classifyHttpStatus distinguishes auth, rate-limit, 5xx, and 4xx errors', () => {
  assert.deepEqual(classifyHttpStatus(401), {
    code: 'PROVIDER_AUTH_ERROR',
    retryable: false,
    shouldTripCircuit: true,
  });
  assert.deepEqual(classifyHttpStatus(429), {
    code: 'PROVIDER_RATE_LIMITED',
    retryable: true,
    shouldTripCircuit: true,
  });
  assert.deepEqual(classifyHttpStatus(503), {
    code: 'PROVIDER_UPSTREAM_5XX',
    retryable: true,
    shouldTripCircuit: true,
  });
  assert.deepEqual(classifyHttpStatus(400), {
    code: 'PROVIDER_BAD_REQUEST',
    retryable: false,
    shouldTripCircuit: false,
  });
});

test('parseProviderJsonResponse extracts upstream error message on non-2xx', async () => {
  const res = new Response(JSON.stringify({ error: { message: 'Quota exceeded' } }), {
    status: 429,
    headers: { 'content-type': 'application/json' },
  });

  await assert.rejects(
    () => parseProviderJsonResponse(res, 'flux'),
    (err: unknown) => {
      assert.ok(err instanceof ProviderExecutionError);
      assert.equal(err.code, 'PROVIDER_RATE_LIMITED');
      assert.match(err.message, /Quota exceeded/);
      assert.equal(err.options.retryable, true);
      return true;
    },
  );
});

test('classifyProviderError marks timeout errors as retryable', () => {
  const classified = classifyProviderError(new Error('Request timed out after 45000ms'));
  assert.equal(classified.code, 'PROVIDER_NETWORK_OR_TIMEOUT');
  assert.equal(classified.retryable, true);
  assert.equal(classified.shouldTripCircuit, true);
});

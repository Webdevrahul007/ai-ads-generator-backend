import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAttemptCircuit,
  type CircuitBreakerConfig,
  type CircuitBreakerState,
  createInitialCircuitState,
  type ProviderCandidateMeta,
  rankCandidateProviders,
  recordCircuitFailure,
  recordCircuitSuccess,
} from './circuit-breaker.logic';

const TEST_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 3,
  openDurationMs: 30_000,
  halfOpenMaxSuccesses: 2,
};

test('circuit opens after reaching failure threshold and allows half-open probe after cooldown', () => {
  let state = createInitialCircuitState();
  state = recordCircuitFailure(state, TEST_CONFIG, 1000);
  assert.equal(state.state, 'closed');
  state = recordCircuitFailure(state, TEST_CONFIG, 2000);
  assert.equal(state.state, 'closed');
  state = recordCircuitFailure(state, TEST_CONFIG, 3000);

  assert.equal(state.state, 'open');
  assert.equal(state.nextAttemptAtMs, 33_000);
  assert.equal(canAttemptCircuit(state, 10_000).allowed, false);
  assert.equal(canAttemptCircuit(state, 10_000).effectiveState, 'open');

  // After openDurationMs elapses, probe is allowed as half_open
  const probeCheck = canAttemptCircuit(state, 33_001);
  assert.equal(probeCheck.allowed, true);
  assert.equal(probeCheck.effectiveState, 'half_open');
});

test('half-open circuit closes after configured consecutive successes and re-opens immediately on failure', () => {
  const halfOpen: CircuitBreakerState = {
    state: 'half_open',
    failureCount: 0,
    successCount: 0,
    openedAtMs: 1000,
    lastFailureAtMs: 1000,
    nextAttemptAtMs: 31_000,
  };

  const firstSuccess = recordCircuitSuccess(halfOpen, TEST_CONFIG);
  assert.equal(firstSuccess.state, 'half_open');
  assert.equal(firstSuccess.successCount, 1);

  const secondSuccess = recordCircuitSuccess(firstSuccess, TEST_CONFIG);
  assert.equal(secondSuccess.state, 'closed');
  assert.equal(secondSuccess.failureCount, 0);

  const failedHalfOpen = recordCircuitFailure(firstSuccess, TEST_CONFIG, 35_000);
  assert.equal(failedHalfOpen.state, 'open');
  assert.equal(failedHalfOpen.nextAttemptAtMs, 65_000);
});

test('rankCandidateProviders excludes disabled, down, and open-circuit providers and follows fallback order', () => {
  const providers: ProviderCandidateMeta[] = [
    {
      slug: 'nano_banana',
      isEnabled: true,
      priority: 10,
      healthStatus: 'healthy',
      supportsFallback: true,
      fallbackProviderSlug: 'flux',
    },
    {
      slug: 'flux',
      isEnabled: true,
      priority: 20,
      healthStatus: 'healthy',
      supportsFallback: true,
      fallbackProviderSlug: 'nano_banana',
    },
    {
      slug: 'disabled_img',
      isEnabled: false,
      priority: 5,
      healthStatus: 'healthy',
      supportsFallback: false,
      fallbackProviderSlug: null,
    },
    {
      slug: 'down_img',
      isEnabled: true,
      priority: 1,
      healthStatus: 'down',
      supportsFallback: false,
      fallbackProviderSlug: null,
    },
  ];

  const circuits = new Map<string, CircuitBreakerState>();
  const rankedAll = rankCandidateProviders(providers, circuits, {
    preferredSlug: 'nano_banana',
    autoFallback: true,
    nowMs: 1000,
  });
  assert.deepEqual(
    rankedAll.map((p) => p.slug),
    ['nano_banana', 'flux'],
  );

  // When primary circuit is open, fallback is ranked first
  circuits.set('nano_banana', {
    state: 'open',
    failureCount: 5,
    successCount: 0,
    openedAtMs: 500,
    lastFailureAtMs: 500,
    nextAttemptAtMs: 50_000,
  });

  const rankedWithOpenPrimary = rankCandidateProviders(providers, circuits, {
    preferredSlug: 'nano_banana',
    autoFallback: true,
    nowMs: 10_000,
  });
  assert.deepEqual(
    rankedWithOpenPrimary.map((p) => p.slug),
    ['flux'],
  );

  // When autoFallback is disabled and preferred is healthy, only preferred is returned
  circuits.clear();
  const rankedNoFallback = rankCandidateProviders(providers, circuits, {
    preferredSlug: 'nano_banana',
    autoFallback: false,
    nowMs: 1000,
  });
  assert.deepEqual(
    rankedNoFallback.map((p) => p.slug),
    ['nano_banana'],
  );
});

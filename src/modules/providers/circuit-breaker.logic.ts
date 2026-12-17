import type { ProviderHealthStatus } from '../../database/entities/platform-admin.entities';

export type CircuitState = 'closed' | 'open' | 'half_open';

export interface CircuitBreakerConfig {
  failureThreshold: number;
  openDurationMs: number;
  halfOpenMaxSuccesses: number;
}

export interface CircuitBreakerState {
  state: CircuitState;
  failureCount: number;
  successCount: number;
  openedAtMs: number | null;
  lastFailureAtMs: number | null;
  nextAttemptAtMs: number | null;
}

export interface ProviderCandidateMeta {
  slug: string;
  isEnabled: boolean;
  priority: number;
  healthStatus: ProviderHealthStatus;
  supportsFallback: boolean;
  fallbackProviderSlug: string | null;
}

export const DEFAULT_CIRCUIT_BREAKER_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 5,
  openDurationMs: 60_000,
  halfOpenMaxSuccesses: 2,
};

export function createInitialCircuitState(): CircuitBreakerState {
  return {
    state: 'closed',
    failureCount: 0,
    successCount: 0,
    openedAtMs: null,
    lastFailureAtMs: null,
    nextAttemptAtMs: null,
  };
}

export function canAttemptCircuit(
  current: CircuitBreakerState | null | undefined,
  nowMs: number,
): { allowed: boolean; effectiveState: CircuitState } {
  const state = current ?? createInitialCircuitState();

  if (state.state === 'closed' || state.state === 'half_open') {
    return { allowed: true, effectiveState: state.state };
  }

  // Open circuit: allow a probe once openDurationMs has elapsed
  if (state.nextAttemptAtMs !== null && nowMs >= state.nextAttemptAtMs) {
    return { allowed: true, effectiveState: 'half_open' };
  }

  return { allowed: false, effectiveState: 'open' };
}

export function recordCircuitSuccess(
  current: CircuitBreakerState | null | undefined,
  config: CircuitBreakerConfig = DEFAULT_CIRCUIT_BREAKER_CONFIG,
): CircuitBreakerState {
  const state = current ?? createInitialCircuitState();

  if (state.state === 'closed') {
    return {
      ...state,
      failureCount: 0,
      successCount: state.successCount + 1,
      openedAtMs: null,
      nextAttemptAtMs: null,
    };
  }

  const nextSuccessCount = state.successCount + 1;
  if (nextSuccessCount >= Math.max(1, config.halfOpenMaxSuccesses)) {
    return createInitialCircuitState();
  }

  return {
    ...state,
    state: 'half_open',
    failureCount: 0,
    successCount: nextSuccessCount,
  };
}

export function recordCircuitFailure(
  current: CircuitBreakerState | null | undefined,
  config: CircuitBreakerConfig = DEFAULT_CIRCUIT_BREAKER_CONFIG,
  nowMs: number,
): CircuitBreakerState {
  const state = current ?? createInitialCircuitState();
  const nextFailures = state.failureCount + 1;
  const threshold = Math.max(1, config.failureThreshold);

  // In half-open, any failure re-opens immediately
  if (state.state === 'half_open' || nextFailures >= threshold) {
    return {
      state: 'open',
      failureCount: nextFailures,
      successCount: 0,
      openedAtMs: nowMs,
      lastFailureAtMs: nowMs,
      nextAttemptAtMs: nowMs + Math.max(1000, config.openDurationMs),
    };
  }

  return {
    ...state,
    state: 'closed',
    failureCount: nextFailures,
    successCount: 0,
    lastFailureAtMs: nowMs,
  };
}

/**
 * Ranks enabled & healthy/degraded candidate providers in deterministic failover order:
 * 1. Preferred provider (if specified, enabled, and circuit permits)
 * 2. Configured fallback provider of preferred (if autoFallback is true)
 * 3. Remaining enabled providers sorted by priority ASC
 */
export function rankCandidateProviders<T extends ProviderCandidateMeta>(
  providers: T[],
  circuitStates: ReadonlyMap<string, CircuitBreakerState>,
  options: {
    preferredSlug?: string;
    autoFallback: boolean;
    nowMs: number;
  },
): T[] {
  const eligible = providers
    .filter((p) => {
      if (!p.isEnabled || p.healthStatus === 'down') return false;
      const check = canAttemptCircuit(circuitStates.get(p.slug), options.nowMs);
      return check.allowed;
    })
    .sort((a, b) => a.priority - b.priority);

  if (!eligible.length) {
    return [];
  }

  const bySlug = new Map(eligible.map((p) => [p.slug, p]));
  const ordered: T[] = [];
  const seen = new Set<string>();

  const pushIfNew = (item?: T) => {
    if (!item || seen.has(item.slug)) return;
    seen.add(item.slug);
    ordered.push(item);
  };

  if (options.preferredSlug) {
    const preferred = bySlug.get(options.preferredSlug);
    pushIfNew(preferred);

    if (!options.autoFallback) {
      return ordered;
    }

    // Follow explicit fallback link from preferred provider if configured & eligible
    const preferredRaw = providers.find((p) => p.slug === options.preferredSlug);
    if (preferredRaw?.supportsFallback && preferredRaw.fallbackProviderSlug) {
      pushIfNew(bySlug.get(preferredRaw.fallbackProviderSlug));
    }
  }

  if (options.autoFallback || !options.preferredSlug) {
    for (const candidate of eligible) {
      pushIfNew(candidate);
      if (!options.autoFallback && ordered.length >= 1) {
        break;
      }
    }
  }

  return ordered;
}

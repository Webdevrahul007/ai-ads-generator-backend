import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';
import { Repository } from 'typeorm';
import type { ProvidersEnvConfig } from '../../config/configuration';
import {
  FeatureFlagEntity,
  ProviderEntity,
  type ProviderCapability,
} from '../../database/entities/platform-admin.entities';
import { RedisService } from '../redis/redis.service';
import {
  canAttemptCircuit,
  type CircuitBreakerConfig,
  type CircuitBreakerState,
  createInitialCircuitState,
  rankCandidateProviders,
  recordCircuitFailure,
  recordCircuitSuccess,
} from './circuit-breaker.logic';
import type {
  BaseProviderAdapter,
  ProviderExecutionContext,
} from './interfaces/provider-adapter.interface';
import { classifyProviderError, ProviderExecutionError } from './provider-error.util';
import { ProviderRegistryService } from './provider-registry.service';

export interface FailoverExecutionResult<T> {
  data: T;
  providerUsed: string;
  fallbackUsed: boolean;
  attempts: Array<{
    providerSlug: string;
    ok: boolean;
    errorCode?: string;
    errorMessage?: string;
    latencyMs: number;
  }>;
  totalLatencyMs: number;
}

const CIRCUIT_REDIS_TTL_SEC = 3600;

@Injectable()
export class ProviderRouterService {
  private readonly fallbackCircuits = new Map<string, CircuitBreakerState>();
  private readonly circuitConfig: CircuitBreakerConfig;

  constructor(
    private readonly registry: ProviderRegistryService,
    private readonly redisService: RedisService,
    @InjectRepository(FeatureFlagEntity)
    private readonly flagRepo: Repository<FeatureFlagEntity>,
    @InjectRepository(ProviderEntity)
    private readonly providerRepo: Repository<ProviderEntity>,
    private readonly logger: PinoLogger,
    configService: ConfigService,
  ) {
    this.logger.setContext(ProviderRouterService.name);
    const providersConfig = configService.getOrThrow<ProvidersEnvConfig>('providers');
    this.circuitConfig = {
      failureThreshold: providersConfig.circuitFailureThreshold,
      openDurationMs: providersConfig.circuitOpenMs,
      halfOpenMaxSuccesses: 2,
    };
  }

  async executeWithFailover<T>(
    capability: ProviderCapability,
    options: {
      preferredSlug?: string;
      correlationId?: string;
      allowFallback?: boolean;
    },
    runner: (
      adapter: BaseProviderAdapter,
      ctx: ProviderExecutionContext,
    ) => Promise<T>,
  ): Promise<FailoverExecutionResult<T>> {
    const startAll = Date.now();
    const entries = await this.registry.getEnabledProviders(capability);
    if (!entries.length) {
      throw new ServiceUnavailableException(
        `No enabled AI provider configured for capability "${capability}".`,
      );
    }

    const autoFallback =
      options.allowFallback !== undefined
        ? options.allowFallback
        : await this.isAutoFallbackEnabled();

    const nowMs = Date.now();
    const circuitStates = new Map<string, CircuitBreakerState>();
    await Promise.all(
      entries.map(async (e) => {
        circuitStates.set(e.provider.slug, await this.getCircuitState(e.provider.slug));
      }),
    );

    const ranked = rankCandidateProviders(
      entries.map((e) => ({
        slug: e.provider.slug,
        isEnabled: e.provider.isEnabled,
        priority: e.provider.priority,
        healthStatus: e.provider.healthStatus,
        supportsFallback: e.provider.supportsFallback,
        fallbackProviderSlug: e.provider.fallbackProviderSlug,
        entry: e,
      })),
      circuitStates,
      {
        preferredSlug: options.preferredSlug,
        autoFallback,
        nowMs,
      },
    );

    if (!ranked.length) {
      throw new ServiceUnavailableException(
        `All enabled "${capability}" providers currently have open circuit breakers or are unavailable.`,
      );
    }

    const attempts: FailoverExecutionResult<T>['attempts'] = [];
    let lastError: unknown;

    for (let i = 0; i < ranked.length; i += 1) {
      const candidate = ranked[i];
      const slug = candidate.slug;
      const adapter = this.registry.getAdapter(slug);
      if (!adapter) {
        continue;
      }

      const withinRateLimit = await this.consumeProviderRateLimit(
        slug,
        candidate.entry.provider.rateLimitRpm,
      );
      if (!withinRateLimit) {
        const rateErr = new ProviderExecutionError(
          slug,
          'PROVIDER_LOCAL_RATE_LIMIT',
          `Local RPM rate limit reached for provider "${slug}".`,
          { retryable: true, shouldTripCircuit: false, statusCode: 429 },
        );
        attempts.push({
          providerSlug: slug,
          ok: false,
          errorCode: rateErr.code,
          errorMessage: rateErr.message,
          latencyMs: 0,
        });
        lastError = rateErr;
        continue;
      }

      const attemptStart = Date.now();
      try {
        const ctx = await this.registry.resolveExecutionContext(
          candidate.entry,
          options.correlationId,
        );
        const data = await runner(adapter, ctx);
        const latencyMs = Date.now() - attemptStart;

        await this.markSuccess(slug);
        attempts.push({ providerSlug: slug, ok: true, latencyMs });

        const fallbackUsed =
          (Boolean(options.preferredSlug) && slug !== options.preferredSlug) || i > 0;

        return {
          data,
          providerUsed: slug,
          fallbackUsed,
          attempts,
          totalLatencyMs: Date.now() - startAll,
        };
      } catch (err) {
        const latencyMs = Date.now() - attemptStart;
        const classified = classifyProviderError(err);
        lastError = err;

        attempts.push({
          providerSlug: slug,
          ok: false,
          errorCode: classified.code,
          errorMessage: classified.message,
          latencyMs,
        });

        this.logger.warn(
          {
            providerSlug: slug,
            capability,
            errorCode: classified.code,
            retryable: classified.retryable,
            correlationId: options.correlationId,
          },
          classified.message,
        );

        if (classified.shouldTripCircuit) {
          await this.markFailure(slug);
        }

        // Do not mask client validation mistakes by failing over on 4xx bad-input errors
        if (!classified.retryable && classified.statusCode && classified.statusCode < 500 && classified.statusCode !== 401 && classified.statusCode !== 403 && classified.statusCode !== 429) {
          throw err;
        }
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new ServiceUnavailableException(`All "${capability}" provider attempts failed.`);
  }

  async getProviderHealthReport() {
    const providers = await this.providerRepo.find({
      order: { capability: 'ASC', priority: 'ASC' },
    });
    const nowMs = Date.now();

    const rows = await Promise.all(
      providers.map(async (p) => {
        const cb = await this.getCircuitState(p.slug);
        const check = canAttemptCircuit(cb, nowMs);
        return {
          slug: p.slug,
          displayName: p.displayName,
          capability: p.capability,
          isEnabled: p.isEnabled,
          priority: p.priority,
          healthStatus: p.healthStatus,
          supportsFallback: p.supportsFallback,
          fallbackProviderSlug: p.fallbackProviderSlug,
          adapterRegistered: Boolean(this.registry.getAdapter(p.slug)),
          circuit: {
            state: check.effectiveState,
            failureCount: cb.failureCount,
            successCount: cb.successCount,
            openedAtMs: cb.openedAtMs,
            nextAttemptAtMs: cb.nextAttemptAtMs,
          },
        };
      }),
    );

    return rows;
  }

  async resetCircuit(slug: string): Promise<CircuitBreakerState> {
    const fresh = createInitialCircuitState();
    await this.saveCircuitState(slug, fresh);
    await this.providerRepo
      .update({ slug }, { healthStatus: 'healthy' })
      .catch(() => undefined);
    return fresh;
  }

  async getCircuitState(slug: string): Promise<CircuitBreakerState> {
    if (this.redisService.client.status === 'ready') {
      const cached = await this.redisService
        .getJson<CircuitBreakerState>(`cb:provider:${slug}`)
        .catch(() => null);
      if (cached) {
        this.fallbackCircuits.set(slug, cached);
        return cached;
      }
    }
    return this.fallbackCircuits.get(slug) ?? createInitialCircuitState();
  }

  private async saveCircuitState(slug: string, state: CircuitBreakerState): Promise<void> {
    this.fallbackCircuits.set(slug, state);
    if (this.redisService.client.status === 'ready') {
      await this.redisService
        .setJson(`cb:provider:${slug}`, state, CIRCUIT_REDIS_TTL_SEC)
        .catch(() => undefined);
    }
  }

  private async markSuccess(slug: string): Promise<void> {
    const prev = await this.getCircuitState(slug);
    const next = recordCircuitSuccess(prev, this.circuitConfig);
    await this.saveCircuitState(slug, next);

    if (prev.state !== 'closed' && next.state === 'closed') {
      await this.providerRepo
        .update({ slug }, { healthStatus: 'healthy' })
        .catch(() => undefined);
      const p = await this.providerRepo.findOne({ where: { slug } }).catch(() => null);
      if (p) await this.registry.invalidateCapabilityCache(p.capability);
    }
  }

  private async markFailure(slug: string): Promise<void> {
    const prev = await this.getCircuitState(slug);
    const next = recordCircuitFailure(prev, this.circuitConfig, Date.now());
    await this.saveCircuitState(slug, next);

    if (next.state === 'open' && prev.state !== 'open') {
      this.logger.error({ providerSlug: slug }, `Circuit breaker OPENED for provider "${slug}"`);
      await this.providerRepo
        .update({ slug }, { healthStatus: 'degraded' })
        .catch(() => undefined);
      const p = await this.providerRepo.findOne({ where: { slug } }).catch(() => null);
      if (p) await this.registry.invalidateCapabilityCache(p.capability);
    }
  }

  private async isAutoFallbackEnabled(): Promise<boolean> {
    if (this.redisService.client.status === 'ready') {
      const cached = await this.redisService
        .getJson<{ isEnabled: boolean }>('flags:auto_fallback')
        .catch(() => null);
      if (cached !== null) return cached.isEnabled;
    }

    try {
      const flag = await this.flagRepo.findOne({ where: { flagKey: 'providers.auto_fallback' } });
      const enabled = flag ? flag.isEnabled : true;
      if (this.redisService.client.status === 'ready') {
        await this.redisService
          .setJson('flags:auto_fallback', { isEnabled: enabled }, 30)
          .catch(() => undefined);
      }
      return enabled;
    } catch {
      return true;
    }
  }

  private async consumeProviderRateLimit(slug: string, rpmLimit: number): Promise<boolean> {
    if (!rpmLimit || rpmLimit <= 0 || this.redisService.client.status !== 'ready') {
      return true;
    }
    try {
      const minuteBucket = Math.floor(Date.now() / 60_000);
      const key = `rl:provider:${slug}:${minuteBucket}`;
      const count = await this.redisService.client.incr(key);
      if (count === 1) {
        await this.redisService.client.expire(key, 65);
      }
      return count <= rpmLimit;
    } catch {
      return true;
    }
  }
}

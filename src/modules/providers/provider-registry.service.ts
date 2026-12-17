import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';
import { Repository } from 'typeorm';
import { decryptSecret } from '../../common/security/crypto.util';
import type { AuthConfig, ProvidersEnvConfig } from '../../config/configuration';
import {
  ProviderEntity,
  ProviderSettingEntity,
  type ProviderCapability,
} from '../../database/entities/platform-admin.entities';
import { RedisService } from '../redis/redis.service';
import type {
  BaseProviderAdapter,
  ProviderExecutionContext,
} from './interfaces/provider-adapter.interface';

export interface CachedProviderEntry {
  provider: ProviderEntity;
  settings: Record<string, unknown>;
}

const PROVIDER_CACHE_TTL_SEC = 60;

@Injectable()
export class ProviderRegistryService {
  private readonly adapters = new Map<string, BaseProviderAdapter>();
  private readonly authConfig: AuthConfig;
  private readonly providersEnv: ProvidersEnvConfig;

  constructor(
    @InjectRepository(ProviderEntity)
    private readonly providerRepo: Repository<ProviderEntity>,
    @InjectRepository(ProviderSettingEntity)
    private readonly settingRepo: Repository<ProviderSettingEntity>,
    private readonly redisService: RedisService,
    private readonly logger: PinoLogger,
    configService: ConfigService,
  ) {
    this.logger.setContext(ProviderRegistryService.name);
    this.authConfig = configService.getOrThrow<AuthConfig>('auth');
    this.providersEnv = configService.getOrThrow<ProvidersEnvConfig>('providers');
  }

  registerAdapter(adapter: BaseProviderAdapter): void {
    this.adapters.set(adapter.slug, adapter);
  }

  getAdapter(slug: string): BaseProviderAdapter | undefined {
    return this.adapters.get(slug);
  }

  listRegisteredAdapterSlugs(): string[] {
    return Array.from(this.adapters.keys());
  }

  async getEnabledProviders(capability: ProviderCapability): Promise<CachedProviderEntry[]> {
    const cacheKey = `providers:enabled:${capability}`;
    if (this.redisService.client.status === 'ready') {
      const cached = await this.redisService.getJson<CachedProviderEntry[]>(cacheKey).catch(() => null);
      if (cached && Array.isArray(cached)) {
        return cached;
      }
    }

    const providers = await this.providerRepo.find({
      where: { capability, isEnabled: true },
      order: { priority: 'ASC' },
    });

    if (!providers.length) {
      return [];
    }

    const allSettings = await this.settingRepo.find();
    const nonSecretMap = new Map<string, Record<string, unknown>>();
    for (const s of allSettings) {
      if (s.isSecret) continue;
      const bucket = nonSecretMap.get(s.providerId) ?? {};
      bucket[s.settingKey] = s.settingValueJson;
      nonSecretMap.set(s.providerId, bucket);
    }

    const entries: CachedProviderEntry[] = providers.map((provider) => ({
      provider,
      settings: nonSecretMap.get(provider.id) ?? {},
    }));

    if (this.redisService.client.status === 'ready') {
      await this.redisService.setJson(cacheKey, entries, PROVIDER_CACHE_TTL_SEC).catch(() => undefined);
    }

    return entries;
  }

  async invalidateCapabilityCache(capability: ProviderCapability): Promise<void> {
    if (this.redisService.client.status !== 'ready') return;
    await this.redisService.del(`providers:enabled:${capability}`).catch(() => undefined);
  }

  async resolveExecutionContext(
    entry: CachedProviderEntry,
    correlationId?: string,
  ): Promise<ProviderExecutionContext> {
    const { provider, settings } = entry;
    const secretSettings = await this.settingRepo.find({
      where: { providerId: provider.id, isSecret: true },
    });

    let dbApiKey = '';
    let dbApiId = '';

    for (const row of secretSettings) {
      if (!row.encryptedValue) continue;
      try {
        const plain = decryptSecret(row.encryptedValue, this.authConfig.tokenEncryptionKey);
        if (row.settingKey === 'api_key') {
          dbApiKey = plain;
        } else if (row.settingKey === 'api_id') {
          dbApiId = plain;
        }
      } catch (err) {
        this.logger.warn(
          { err, providerSlug: provider.slug, settingKey: row.settingKey },
          'Failed to decrypt provider secret setting',
        );
      }
    }

    const envCreds = this.getEnvCredentialsForSlug(provider.slug);
    const apiKey = dbApiKey || envCreds.apiKey;
    const apiSecretId = dbApiId || envCreds.apiId;

    return {
      provider,
      apiKey,
      apiSecretId: apiSecretId || undefined,
      settings,
      timeoutMs: provider.timeoutMs || 60_000,
      correlationId,
    };
  }

  assertAdapterFor(slug: string): BaseProviderAdapter {
    const adapter = this.adapters.get(slug);
    if (!adapter) {
      throw new ServiceUnavailableException(`No provider adapter registered for "${slug}".`);
    }
    return adapter;
  }

  private getEnvCredentialsForSlug(slug: string): { apiKey: string; apiId?: string } {
    switch (slug) {
      case 'nano_banana':
        return {
          apiKey: this.providersEnv.nanoBananaApiKey || this.providersEnv.geminiApiKey,
        };
      case 'flux':
        return { apiKey: this.providersEnv.fluxApiKey };
      case 'fal_ai':
        return { apiKey: this.providersEnv.falAiApiKey };
      case 'shotstack':
        return { apiKey: this.providersEnv.shotstackApiKey };
      case 'heygen':
        return { apiKey: this.providersEnv.heygenApiKey };
      case 'creatify':
        return {
          apiId: this.providersEnv.creatifyApiId,
          apiKey: this.providersEnv.creatifyApiKey,
        };
      case 'gemini':
        return { apiKey: this.providersEnv.geminiApiKey };
      default:
        return { apiKey: '' };
    }
  }
}

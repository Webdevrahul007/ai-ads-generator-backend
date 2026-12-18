import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis, { type RedisOptions } from 'ioredis';
import { PinoLogger } from 'nestjs-pino';
import { v4 as uuidv4 } from 'uuid';
import type { RedisConfig } from '../../config/configuration';

export const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

export interface AcquiredLock {
  key: string;
  token: string;
  release: () => Promise<boolean>;
}

export function buildRedisOptions(config: RedisConfig): RedisOptions {
  return {
    host: config.host,
    port: config.port,
    password: config.password || undefined,
    db: config.db,
    keyPrefix: config.keyPrefix,
    lazyConnect: true,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    tls: config.tls ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
    retryStrategy: (times: number) => Math.min(times * 250, 5000),
  };
}

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  public readonly client: Redis;
  public readonly pubClient: Redis;
  public readonly subClient: Redis;
  private readonly redisConfig: RedisConfig;

  constructor(
    configService: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(RedisService.name);
    this.redisConfig = configService.getOrThrow<RedisConfig>('redis');
    const options = buildRedisOptions(this.redisConfig);

    this.client = new Redis(options);
    this.pubClient = new Redis({ ...options, keyPrefix: undefined });
    this.subClient = new Redis({ ...options, keyPrefix: undefined });

    for (const [label, conn] of [
      ['client', this.client],
      ['pub', this.pubClient],
      ['sub', this.subClient],
    ] as const) {
      conn.on('error', (err: Error) => {
        this.logger.warn({ err, redisConnection: label }, 'Redis connection error');
      });
    }
  }

  async onModuleInit(): Promise<void> {
    try {
      await Promise.all([
        this.client.connect().catch(() => undefined),
        this.pubClient.connect().catch(() => undefined),
        this.subClient.connect().catch(() => undefined),
      ]);
    } catch (err) {
      this.logger.warn({ err }, 'Redis initial connection deferred');
    }
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled([
      this.client.quit(),
      this.pubClient.quit(),
      this.subClient.quit(),
    ]);
  }

  async ping(timeoutMs = 1000): Promise<{ ok: boolean; latencyMs?: number; error?: string }> {
    const start = Date.now();
    try {
      if (this.client.status !== 'ready') {
        return {
          ok: false,
          error: `Redis unavailable (status: ${this.client.status})`,
        };
      }
      const res = await Promise.race([
        this.client.ping(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Redis ping timeout')), timeoutMs),
        ),
      ]);
      return { ok: res === 'PONG', latencyMs: Date.now() - start };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Redis ping failed',
      };
    }
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setJson(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const serialized = JSON.stringify(value);
    if (ttlSeconds && ttlSeconds > 0) {
      await this.client.set(key, serialized, 'EX', Math.floor(ttlSeconds));
    } else {
      await this.client.set(key, serialized);
    }
  }

  async del(key: string): Promise<number> {
    return this.client.del(key);
  }

  async claimIdempotencyKey(key: string, payload: string, ttlMs: number): Promise<boolean> {
    const result = await this.client.set(`idemp:${key}`, payload, 'PX', ttlMs, 'NX');
    return result === 'OK';
  }

  async acquireLock(resource: string, ttlMs = 15000): Promise<AcquiredLock | null> {
    const lockKey = `lock:${resource}`;
    const token = uuidv4();
    const acquired = await this.client.set(lockKey, token, 'PX', ttlMs, 'NX');
    if (acquired !== 'OK') {
      return null;
    }
    return {
      key: lockKey,
      token,
      release: () => this.releaseLock(lockKey, token),
    };
  }

  async releaseLock(lockKey: string, token: string): Promise<boolean> {
    const deleted = await this.client.eval(RELEASE_LOCK_LUA, 1, lockKey, token);
    return Number(deleted) === 1;
  }

  async publishEvent(channel: string, event: Record<string, unknown>): Promise<number> {
    const prefixedChannel = `${this.redisConfig.keyPrefix}${channel}`;
    return this.pubClient.publish(prefixedChannel, JSON.stringify(event));
  }
}

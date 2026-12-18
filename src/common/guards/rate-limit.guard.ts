import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { RedisService } from '../../modules/redis/redis.service';

export interface RateLimitOptions {
  limit: number;
  windowSec: number;
  keyPrefix?: string;
  scope?: 'actor' | 'ip' | 'global';
  failClosed?: boolean;
}

export const RATE_LIMIT_KEY = 'adcrex:rate_limit';
export const SKIP_RATE_LIMIT_KEY = 'adcrex:skip_rate_limit';

export const RateLimit = (options: RateLimitOptions) => SetMetadata(RATE_LIMIT_KEY, options);
export const SkipRateLimit = () => SetMetadata(SKIP_RATE_LIMIT_KEY, true);

export const DEFAULT_RATE_LIMIT: RateLimitOptions = {
  limit: 120,
  windowSec: 60,
  scope: 'actor',
};

export const RATE_LIMIT_INCR_LUA = `
local count = redis.call('INCR', KEYS[1])
local ttl = redis.call('TTL', KEYS[1])
if count == 1 or ttl < 0 then
  redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
  ttl = tonumber(ARGV[1])
end
return { count, ttl }
`.trim();

export function normalizeClientIp(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  let ip = raw.trim();
  if (!ip) {
    return null;
  }
  // Strip IPv6 bracket notation or zone index (e.g. [::1] or fe80::1%eth0)
  if (ip.startsWith('[') && ip.endsWith(']')) {
    ip = ip.slice(1, -1);
  }
  const zoneIdx = ip.indexOf('%');
  if (zoneIdx !== -1) {
    ip = ip.slice(0, zoneIdx);
  }
  if (ip.toLowerCase().startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  return ip.toLowerCase() || null;
}

export function extractClientIp(
  req: Pick<Partial<Request>, 'ip' | 'socket'> | undefined | null,
): string | null {
  return (
    normalizeClientIp(req?.ip) ??
    normalizeClientIp(req?.socket?.remoteAddress)
  );
}

interface MemoryBucket {
  count: number;
  expiresAtMs: number;
}

const RATE_LIMIT_APPLIED = Symbol('adcrex:rate_limit_applied');
const MAX_FALLBACK_BUCKETS = 10_000;

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly fallbackBuckets = new Map<string, MemoryBucket>();

  constructor(
    private readonly reflector: Reflector,
    private readonly redisService: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const req = http.getRequest<
      Request & { user?: { id?: string }; [RATE_LIMIT_APPLIED]?: boolean }
    >();
    if (req[RATE_LIMIT_APPLIED]) {
      return true;
    }

    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skip) {
      return true;
    }

    const options =
      this.reflector.getAllAndOverride<RateLimitOptions | undefined>(RATE_LIMIT_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? DEFAULT_RATE_LIMIT;

    req[RATE_LIMIT_APPLIED] = true;
    const res = http.getResponse<Response>();

    const scope = options.scope ?? 'actor';
    const clientIp = extractClientIp(req);
    const subject =
      scope === 'global'
        ? 'global'
        : scope === 'ip'
          ? `ip:${clientIp ?? 'unknown'}`
          : req.user?.id
            ? `user:${req.user.id}`
            : `ip:${clientIp ?? 'anonymous'}`;
    const routeKey = `${req.method}:${req.route?.path ?? req.path}`;
    const bucketKey = `rl:${options.keyPrefix ?? routeKey}:${subject}`;

    const { count, ttlSec } = await this.incrementCounter(
      bucketKey,
      options.windowSec,
      Boolean(options.failClosed),
    );
    const remaining = Math.max(0, options.limit - count);
    const resetAtEpochSec = Math.floor(Date.now() / 1000) + ttlSec;

    res.setHeader('X-RateLimit-Limit', String(options.limit));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(resetAtEpochSec));

    if (count > options.limit) {
      res.setHeader('Retry-After', String(ttlSec));
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          error: 'Too Many Requests',
          code: 'RATE_LIMIT_EXCEEDED',
          message: `Rate limit exceeded. Retry after ${ttlSec}s.`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  private async incrementCounter(
    key: string,
    windowSec: number,
    failClosed: boolean,
  ): Promise<{ count: number; ttlSec: number }> {
    const client = this.redisService?.client as
      | (typeof this.redisService.client & {
          eval?: (script: string, numkeys: number, ...args: string[]) => Promise<unknown>;
        })
      | undefined;

    if (client?.status === 'ready') {
      try {
        if (typeof client.eval === 'function') {
          const result = await client.eval(RATE_LIMIT_INCR_LUA, 1, key, String(windowSec));
          if (Array.isArray(result) && result.length >= 2) {
            const count = Number(result[0]);
            const rawTtl = Number(result[1]);
            if (Number.isFinite(count) && count > 0) {
              return {
                count,
                ttlSec: Number.isFinite(rawTtl) && rawTtl > 0 ? rawTtl : windowSec,
              };
            }
          }
        }

        const count = await client.incr(key);
        let ttl = await client.ttl(key);
        if (count === 1 || ttl < 0) {
          await client.expire(key, windowSec);
          ttl = windowSec;
        }
        return { count, ttlSec: ttl > 0 ? ttl : windowSec };
      } catch {
        if (failClosed && process.env.NODE_ENV === 'production') {
          throw new HttpException(
            {
              statusCode: HttpStatus.SERVICE_UNAVAILABLE,
              error: 'Service Unavailable',
              code: 'RATE_LIMIT_UNAVAILABLE',
              message: 'Rate limiting service temporarily unavailable.',
            },
            HttpStatus.SERVICE_UNAVAILABLE,
          );
        }
        // Fallback cleanly to in-memory counter if Redis errors transiently
      }
    } else if (failClosed && process.env.NODE_ENV === 'production') {
      throw new HttpException(
        {
          statusCode: HttpStatus.SERVICE_UNAVAILABLE,
          error: 'Service Unavailable',
          code: 'RATE_LIMIT_UNAVAILABLE',
          message: 'Rate limiting service temporarily unavailable.',
        },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    const now = Date.now();
    this.pruneExpiredBuckets(now);

    const existing = this.fallbackBuckets.get(key);
    if (!existing || existing.expiresAtMs <= now) {
      this.fallbackBuckets.set(key, { count: 1, expiresAtMs: now + windowSec * 1000 });
      return { count: 1, ttlSec: windowSec };
    }
    existing.count += 1;
    const ttlSec = Math.max(1, Math.ceil((existing.expiresAtMs - now) / 1000));
    return { count: existing.count, ttlSec };
  }

  private pruneExpiredBuckets(nowMs: number): void {
    if (this.fallbackBuckets.size < MAX_FALLBACK_BUCKETS) {
      return;
    }
    for (const [bucketKey, bucket] of this.fallbackBuckets.entries()) {
      if (bucket.expiresAtMs <= nowMs) {
        this.fallbackBuckets.delete(bucketKey);
      }
    }
    if (this.fallbackBuckets.size >= MAX_FALLBACK_BUCKETS) {
      // Evict the lowest-count / soonest-to-expire bucket so active/throttled buckets cannot be pushed out
      let victimKey: string | undefined;
      let victimBucket: MemoryBucket | undefined;
      for (const [bucketKey, bucket] of this.fallbackBuckets.entries()) {
        if (
          !victimBucket ||
          bucket.count < victimBucket.count ||
          (bucket.count === victimBucket.count && bucket.expiresAtMs < victimBucket.expiresAtMs)
        ) {
          victimKey = bucketKey;
          victimBucket = bucket;
        }
      }
      if (victimKey) {
        this.fallbackBuckets.delete(victimKey);
      }
    }
  }
}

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
}

export const RATE_LIMIT_KEY = 'adcrex:rate_limit';
export const RateLimit = (options: RateLimitOptions) => SetMetadata(RATE_LIMIT_KEY, options);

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

    const options = this.reflector.getAllAndOverride<RateLimitOptions | undefined>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!options) {
      return true;
    }

    req[RATE_LIMIT_APPLIED] = true;
    const res = http.getResponse<Response>();

    const actor = req.user?.id ?? req.ip ?? 'anonymous';
    const routeKey = `${req.method}:${req.route?.path ?? req.path}`;
    const bucketKey = `rl:${options.keyPrefix ?? routeKey}:${actor}`;

    const { count, ttlSec } = await this.incrementCounter(bucketKey, options.windowSec);
    const remaining = Math.max(0, options.limit - count);

    res.setHeader('X-RateLimit-Limit', String(options.limit));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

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
  ): Promise<{ count: number; ttlSec: number }> {
    if (this.redisService.client.status === 'ready') {
      try {
        const count = await this.redisService.client.incr(key);
        if (count === 1) {
          await this.redisService.client.expire(key, windowSec);
        }
        const ttl = await this.redisService.client.ttl(key);
        return { count, ttlSec: ttl > 0 ? ttl : windowSec };
      } catch {
        // Fallback cleanly to in-memory counter if Redis errors transiently
      }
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
      const oldestKey = this.fallbackBuckets.keys().next().value;
      if (oldestKey) {
        this.fallbackBuckets.delete(oldestKey);
      }
    }
  }
}

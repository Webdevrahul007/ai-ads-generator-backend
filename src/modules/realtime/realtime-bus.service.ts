import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import { filter, map, Observable, Subject } from 'rxjs';
import type { RedisConfig } from '../../config/configuration';
import type { JobStatus } from '../../database/entities/media-generation.entities';
import { RedisService } from '../redis/redis.service';

export interface RealtimeJobEvent {
  event: 'job.progress' | 'variant.progress' | 'canvas.updated';
  organizationId: string;
  generationJobId?: string;
  variantId?: string;
  libraryItemId?: string;
  status?: JobStatus | string;
  progressPct?: number;
  currentStage?: string;
  providerSlug?: string;
  fallbackUsed?: boolean;
  outputSummaryJson?: Record<string, unknown> | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  payload?: Record<string, unknown>;
  timestamp: string;
}

@Injectable()
export class RealtimeBusService implements OnModuleInit, OnModuleDestroy {
  private readonly events$ = new Subject<RealtimeJobEvent>();
  private readonly patternPrefix: string;
  private subscribed = false;

  constructor(
    private readonly redisService: RedisService,
    private readonly logger: PinoLogger,
    configService: ConfigService,
  ) {
    this.logger.setContext(RealtimeBusService.name);
    const redisConfig = configService.getOrThrow<RedisConfig>('redis');
    this.patternPrefix = `${redisConfig.keyPrefix}job:progress:*`;
  }

  async onModuleInit(): Promise<void> {
    this.redisService.subClient.on('pmessage', (_pattern: string, channel: string, message: string) => {
      try {
        const parsed = JSON.parse(message) as RealtimeJobEvent;
        if (
          parsed &&
          typeof parsed.organizationId === 'string' &&
          parsed.organizationId.trim() &&
          channel.endsWith(`:${parsed.organizationId}`)
        ) {
          this.events$.next(parsed);
        }
      } catch {
        // ignore malformed pub/sub message
      }
    });

    if (this.redisService.subClient.status === 'ready') {
      await this.subscribePattern();
    } else {
      this.redisService.subClient.on('ready', () => {
        void this.subscribePattern();
      });
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.subscribed && this.redisService.subClient.status === 'ready') {
      await this.redisService.subClient.punsubscribe(this.patternPrefix).catch(() => undefined);
    }
    this.events$.complete();
  }

  async publish(event: Omit<RealtimeJobEvent, 'timestamp'> & { timestamp?: string }): Promise<void> {
    const envelope: RealtimeJobEvent = {
      ...event,
      timestamp: event.timestamp ?? new Date().toISOString(),
    };

    if (this.redisService.pubClient.status === 'ready') {
      await this.redisService
        .publishEvent(
          `job:progress:${envelope.organizationId}`,
          envelope as unknown as Record<string, unknown>,
        )
        .catch(() => {
          this.events$.next(envelope);
        });
      return;
    }

    // Fallback to in-process Subject when Redis pub/sub is offline
    this.events$.next(envelope);
  }

  observeOrganization(organizationId: string, jobIdFilter?: string): Observable<RealtimeJobEvent> {
    return this.events$.asObservable().pipe(
      filter((evt) => evt.organizationId === organizationId),
      filter((evt) => !jobIdFilter || evt.generationJobId === jobIdFilter),
      map((evt) => evt),
    );
  }

  observeAll(): Observable<RealtimeJobEvent> {
    return this.events$.asObservable();
  }

  private async subscribePattern(): Promise<void> {
    if (this.subscribed) return;
    try {
      await this.redisService.subClient.psubscribe(this.patternPrefix);
      this.subscribed = true;
    } catch (err) {
      this.logger.warn({ err }, 'Deferred Redis psubscribe for realtime job events');
    }
  }
}

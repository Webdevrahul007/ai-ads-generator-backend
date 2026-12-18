import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { type JobsOptions, Queue } from 'bullmq';
import Redis from 'ioredis';
import { PinoLogger } from 'nestjs-pino';
import { Repository } from 'typeorm';
import type { RedisConfig } from '../../config/configuration';
import {
  GenerationJobEntity,
  type JobStatus,
} from '../../database/entities/media-generation.entities';
import {
  QueueJobRecordEntity,
  type QueueRecordStatus,
} from '../../database/entities/platform-admin.entities';
import { RealtimeBusService } from '../realtime/realtime-bus.service';
import { RedisService } from '../redis/redis.service';
import {
  buildBullJobId,
  DEFAULT_QUEUE_JOB_OPTIONS,
  normalizeBullPrefix,
  redactSensitivePayload,
  scopeQueueIdempotencyKey,
} from './queue-policy.util';
import {
  ALL_QUEUE_NAMES,
  type DeadLetterJobPayload,
  QUEUE_NAMES,
  type QueueName,
} from './queue.constants';

export interface EnqueueOptions extends JobsOptions {
  organizationId?: string;
  generationJobId?: string;
  idempotencyKey?: string;
}

@Injectable()
export class QueueManagerService implements OnModuleInit, OnModuleDestroy {
  private readonly queues = new Map<QueueName, Queue>();
  private readonly bullConnection: Redis;
  private readonly bullPrefix: string;
  private readonly cancelKeyPrefix = 'cancel:gen:';
  private readonly cancelMarkerTtlSec = 3600;

  constructor(
    configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly realtimeBus: RealtimeBusService,
    @InjectRepository(QueueJobRecordEntity)
    private readonly queueRecordRepo: Repository<QueueJobRecordEntity>,
    @InjectRepository(GenerationJobEntity)
    private readonly genJobRepo: Repository<GenerationJobEntity>,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(QueueManagerService.name);
    const redisConfig = configService.getOrThrow<RedisConfig>('redis');
    this.bullPrefix = normalizeBullPrefix(redisConfig.keyPrefix);

    // BullMQ strictly requires maxRetriesPerRequest: null and NO ioredis keyPrefix
    this.bullConnection = new Redis({
      host: redisConfig.host,
      port: redisConfig.port,
      password: redisConfig.password || undefined,
      db: redisConfig.db,
      tls: redisConfig.tls ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
      lazyConnect: true,
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      retryStrategy: (times: number) => Math.min(times * 500, 5000),
    });

    this.bullConnection.on('error', (err: Error) => {
      this.logger.warn({ err }, 'BullMQ Redis connection warning');
    });

    for (const queueName of ALL_QUEUE_NAMES) {
      const queue = new Queue(queueName, {
        connection: this.bullConnection,
        prefix: this.bullPrefix,
        defaultJobOptions: DEFAULT_QUEUE_JOB_OPTIONS[queueName],
      });
      queue.on('error', (err: Error) => {
        this.logger.warn({ err, queueName }, 'BullMQ queue error');
      });
      this.queues.set(queueName, queue);
    }
  }

  getConnection(): Redis {
    return this.bullConnection;
  }

  getBullPrefix(): string {
    return this.bullPrefix;
  }

  isRedisReady(): boolean {
    return this.bullConnection.status === 'ready';
  }

  async onModuleInit(): Promise<void> {
    await this.bullConnection.connect().catch((err: unknown) => {
      this.logger.warn({ err }, 'BullMQ Redis connection deferred (offline)');
    });
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled(Array.from(this.queues.values()).map((q) => q.close()));
    await this.bullConnection.quit().catch(() => undefined);
  }

  async enqueue<T extends Record<string, unknown>>(
    queueName: QueueName,
    jobName: string,
    payload: T,
    options: EnqueueOptions = {},
  ): Promise<{ bullJobId: string; queueName: QueueName; deduplicated: boolean }> {
    if (!this.isRedisReady()) {
      throw new ServiceUnavailableException(
        'Job queue broker (Redis) is currently unavailable. Please retry momentarily.',
      );
    }

    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Unknown queue "${queueName}"`);
    }

    if (
      options.generationJobId &&
      queueName !== QUEUE_NAMES.DLQ &&
      (await this.isGenerationJobCancelled(options.generationJobId, options.organizationId))
    ) {
      throw new BadRequestException('Generation job was cancelled.');
    }

    const payloadOrgId =
      typeof payload.organizationId === 'string' && payload.organizationId.trim()
        ? payload.organizationId.trim()
        : undefined;
    const effectiveOrgId = options.organizationId?.trim() || payloadOrgId;
    const tenantScope = effectiveOrgId || 'platform';
    const scopedIdempotencyKey = options.idempotencyKey
      ? scopeQueueIdempotencyKey(tenantScope, options.idempotencyKey)
      : null;

    if (options.idempotencyKey && scopedIdempotencyKey && this.redisService.client.status === 'ready') {
      const claimed = await this.redisService.claimIdempotencyKey(
        `queue:${queueName}:${scopedIdempotencyKey}`,
        jobName,
        60 * 60 * 1000,
      );
      if (!claimed) {
        const existingId = buildBullJobId(queueName, options.idempotencyKey, tenantScope);
        return { bullJobId: existingId, queueName, deduplicated: true };
      }
    }

    const defaults = DEFAULT_QUEUE_JOB_OPTIONS[queueName];
    const customJobId = options.idempotencyKey
      ? buildBullJobId(queueName, options.idempotencyKey, tenantScope)
      : options.jobId;

    const mergedOptions: JobsOptions = {
      ...defaults,
      ...options,
      ...(customJobId ? { jobId: customJobId } : {}),
    };

    const job = await queue.add(jobName, payload, mergedOptions);
    const bullJobId = String(job.id ?? customJobId ?? '');

    await this.upsertQueueRecord({
      queueName,
      bullJobId,
      generationJobId: options.generationJobId ?? null,
      organizationId: effectiveOrgId ?? null,
      jobName,
      idempotencyKey: scopedIdempotencyKey ? scopedIdempotencyKey.slice(0, 128) : null,
      status: 'waiting',
      attemptsMade: 0,
      maxAttempts: mergedOptions.attempts ?? 3,
      payloadJson: redactSensitivePayload(payload) as Record<string, unknown>,
    });

    return { bullJobId, queueName, deduplicated: false };
  }

  async enqueueDeadLetter(payload: DeadLetterJobPayload): Promise<void> {
    const dlq = this.queues.get(QUEUE_NAMES.DLQ);
    if (dlq && this.isRedisReady()) {
      await dlq
        .add('dead-letter', payload, {
          ...DEFAULT_QUEUE_JOB_OPTIONS[QUEUE_NAMES.DLQ],
          jobId: buildBullJobId('dlq', `${payload.originalQueue}_${payload.originalJobId}`),
        })
        .catch((err: unknown) => {
          this.logger.error({ err, payload }, 'Failed to push job into BullMQ DLQ');
        });
    }

    await this.markQueueRecordStatus(payload.originalQueue, payload.originalJobId, {
      status: 'dead_letter',
      attemptsMade: payload.attemptsMade,
      failedReason: payload.failedReason,
      stacktrace: payload.stacktrace ?? null,
      finishedAt: new Date(),
    });
  }

  async upsertQueueRecord(input: {
    queueName: string;
    bullJobId: string;
    generationJobId?: string | null;
    organizationId?: string | null;
    jobName: string;
    idempotencyKey?: string | null;
    status: QueueRecordStatus;
    attemptsMade?: number;
    maxAttempts?: number;
    payloadJson?: Record<string, unknown> | null;
  }): Promise<void> {
    try {
      let existing = await this.queueRecordRepo.findOne({
        where: { queueName: input.queueName, bullJobId: input.bullJobId },
      });

      if (!existing) {
        existing = this.queueRecordRepo.create({
          queueName: input.queueName,
          bullJobId: input.bullJobId,
          generationJobId: input.generationJobId ?? null,
          organizationId: input.organizationId ?? null,
          jobName: input.jobName,
          idempotencyKey: input.idempotencyKey ?? null,
          status: input.status,
          attemptsMade: input.attemptsMade ?? 0,
          maxAttempts: input.maxAttempts ?? 3,
          payloadJson: input.payloadJson ?? null,
        });
      } else {
        existing.status = input.status;
        if (input.attemptsMade !== undefined) existing.attemptsMade = input.attemptsMade;
      }

      await this.queueRecordRepo.save(existing);
    } catch (err) {
      this.logger.warn({ err, queueName: input.queueName }, 'Unable to persist queue_job_records row');
    }
  }

  async markQueueRecordStatus(
    queueName: string,
    bullJobId: string,
    patch: {
      status: QueueRecordStatus;
      attemptsMade?: number;
      resultJson?: Record<string, unknown> | null;
      failedReason?: string | null;
      stacktrace?: string | null;
      nextRetryAt?: Date | null;
      processedAt?: Date | null;
      finishedAt?: Date | null;
    },
  ): Promise<void> {
    try {
      const updatePayload: Record<string, unknown> = { status: patch.status };
      if (patch.attemptsMade !== undefined) updatePayload.attemptsMade = patch.attemptsMade;
      if (patch.resultJson !== undefined) updatePayload.resultJson = patch.resultJson;
      if (patch.failedReason !== undefined) updatePayload.failedReason = patch.failedReason;
      if (patch.stacktrace !== undefined) updatePayload.stacktrace = patch.stacktrace;
      if (patch.nextRetryAt !== undefined) updatePayload.nextRetryAt = patch.nextRetryAt;
      if (patch.processedAt !== undefined) updatePayload.processedAt = patch.processedAt;
      if (patch.finishedAt !== undefined) updatePayload.finishedAt = patch.finishedAt;

      await this.queueRecordRepo.update(
        { queueName, bullJobId },
        updatePayload as Parameters<Repository<QueueJobRecordEntity>['update']>[1],
      );
    } catch (err) {
      this.logger.warn({ err, queueName, bullJobId }, 'Failed to update queue_job_records status');
    }
  }

  async markGenerationJobCancelled(generationJobId: string): Promise<void> {
    if (this.redisService.client.status === 'ready') {
      await this.redisService.client
        .set(`${this.cancelKeyPrefix}${generationJobId}`, '1', 'EX', this.cancelMarkerTtlSec)
        .catch(() => undefined);
    }
  }

  async isGenerationJobCancelled(
    generationJobId: string,
    organizationId?: string,
  ): Promise<boolean> {
    if (!generationJobId) return false;

    if (this.redisService.client.status === 'ready') {
      const marker = await this.redisService.client
        .get(`${this.cancelKeyPrefix}${generationJobId}`)
        .catch(() => null);
      if (marker === '1') {
        return true;
      }
    }

    const job = await this.genJobRepo
      .findOne({
        where: organizationId ? { id: generationJobId, organizationId } : { id: generationJobId },
      })
      .catch(() => null);

    if (!job) return false;

    return job.status === 'cancelled' || (job.creditsReserved > 0 && job.creditsCharged === 0);
  }

  async cancelGenerationQueueJobs(
    generationJobId: string,
    organizationId: string,
  ): Promise<{ removedCount: number }> {
    await this.markGenerationJobCancelled(generationJobId);

    const records = await this.queueRecordRepo
      .find({ where: { generationJobId, organizationId } })
      .catch(() => []);

    let removedCount = 0;
    for (const record of records) {
      if (this.isRedisReady()) {
        const queue = this.queues.get(record.queueName as QueueName);
        if (queue) {
          const bullJob = await queue.getJob(record.bullJobId).catch(() => null);
          if (bullJob) {
            await bullJob
              .remove()
              .then(() => {
                removedCount += 1;
              })
              .catch(() => undefined);
          }
        }
      }

      if (record.status !== 'completed' && record.status !== 'dead_letter') {
        await this.markQueueRecordStatus(record.queueName, record.bullJobId, {
          status: 'failed',
          failedReason: 'Cancelled by user',
          finishedAt: new Date(),
        });
      }
    }

    return { removedCount };
  }

  async updateGenerationJobProgress(
    generationJobId: string,
    organizationId: string,
    patch: {
      status?: JobStatus;
      progressPct?: number;
      currentStage?: string;
      providerSlug?: string;
      fallbackUsed?: boolean;
      outputSummaryJson?: Record<string, unknown> | null;
      errorCode?: string | null;
      errorMessage?: string | null;
      startedAt?: Date | null;
      completedAt?: Date | null;
    },
  ): Promise<void> {
    if (patch.status !== 'cancelled') {
      const cancelled = await this.isGenerationJobCancelled(generationJobId, organizationId);
      if (cancelled) {
        return;
      }
    }

    try {
      await this.genJobRepo.update(
        { id: generationJobId, organizationId },
        patch as Parameters<Repository<GenerationJobEntity>['update']>[1],
      );
    } catch (err) {
      this.logger.warn({ err, generationJobId }, 'Failed to update generation_jobs progress');
    }

    await this.realtimeBus.publish({
      event: 'job.progress',
      generationJobId,
      organizationId,
      status: patch.status,
      progressPct: patch.progressPct,
      currentStage: patch.currentStage,
      providerSlug: patch.providerSlug,
      fallbackUsed: patch.fallbackUsed,
      outputSummaryJson: patch.outputSummaryJson,
      errorCode: patch.errorCode,
      errorMessage: patch.errorMessage,
    });
  }

  async getQueueMetrics() {
    const queueStats: Record<string, unknown> = {};
    const redisConnected = this.isRedisReady();

    if (redisConnected) {
      await Promise.all(
        ALL_QUEUE_NAMES.map(async (name) => {
          const q = this.queues.get(name);
          if (!q) return;
          try {
            queueStats[name] = await q.getJobCounts(
              'waiting',
              'active',
              'completed',
              'failed',
              'delayed',
              'waiting-children',
            );
          } catch {
            queueStats[name] = { error: 'metrics unavailable' };
          }
        }),
      );
    }

    let recentRecords: QueueJobRecordEntity[] = [];
    let deadLetterRecords: QueueJobRecordEntity[] = [];
    try {
      recentRecords = await this.queueRecordRepo.find({
        order: { createdAt: 'DESC' },
        take: 25,
      });
      deadLetterRecords = await this.queueRecordRepo.find({
        where: { status: 'dead_letter' },
        order: { updatedAt: 'DESC' },
        take: 25,
      });
    } catch {
      // MySQL offline fallback
    }

    return {
      redisConnected,
      queues: queueStats,
      deadLetterCount: deadLetterRecords.length,
      deadLetterRecords,
      recentRecords,
    };
  }

  async replayDeadLetterRecord(recordId: string) {
    const record = await this.queueRecordRepo.findOne({ where: { id: recordId } });
    if (!record || record.status !== 'dead_letter') {
      throw new NotFoundException('Dead-letter queue record not found.');
    }

    if (
      record.generationJobId &&
      (await this.isGenerationJobCancelled(record.generationJobId, record.organizationId ?? undefined))
    ) {
      throw new BadRequestException('Cannot replay a cancelled generation job.');
    }

    const queueName = record.queueName as QueueName;
    const payload = (record.payloadJson ?? {}) as Record<string, unknown>;
    const replayed = await this.enqueue(queueName, record.jobName, payload, {
      organizationId: record.organizationId ?? undefined,
      generationJobId: record.generationJobId ?? undefined,
      jobId: `replay_${record.id}_${Date.now()}`,
    });

    return {
      replayed: true,
      originalRecordId: record.id,
      ...replayed,
    };
  }
}

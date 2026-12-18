import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job, UnrecoverableError, Worker } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import type { WorkerConfig } from '../../config/configuration';
import {
  GenerationWorkersProcessor,
  JOB_CANCELLED_ERROR_MESSAGE,
} from './processors/generation-workers.processor';
import { SystemWorkersProcessor } from './processors/system-workers.processor';
import { QueueManagerService } from './queue-manager.service';
import {
  computeNextRetryDate,
  redactSensitivePayload,
  shouldRouteToDeadLetter,
} from './queue-policy.util';
import { QUEUE_NAMES, type QueueName } from './queue.constants';

@Injectable()
export class WorkerRunnerService implements OnModuleInit, OnModuleDestroy {
  private readonly workers: Worker[] = [];
  private readonly workerConfig: WorkerConfig;

  constructor(
    configService: ConfigService,
    private readonly queueManager: QueueManagerService,
    private readonly genProcessor: GenerationWorkersProcessor,
    private readonly sysProcessor: SystemWorkersProcessor,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(WorkerRunnerService.name);
    this.workerConfig = configService.getOrThrow<WorkerConfig>('worker');
  }

  async onModuleInit(): Promise<void> {
    if (!this.workerConfig.enabled) {
      this.logger.info('BullMQ workers disabled via WORKER_ENABLED=false');
      return;
    }

    const connection = this.queueManager.getConnection();
    const prefix = this.queueManager.getBullPrefix();
    const concurrency = this.workerConfig.concurrency;

    const specs: Array<{
      queueName: QueueName;
      concurrency: number;
      handler: (job: Job) => Promise<Record<string, unknown>>;
    }> = [
      {
        queueName: QUEUE_NAMES.IMAGE_GENERATION,
        concurrency,
        handler: (job) => this.genProcessor.processImageJob(job),
      },
      {
        queueName: QUEUE_NAMES.VIDEO_GENERATION,
        concurrency: Math.max(1, Math.floor(concurrency / 2)),
        handler: (job) => this.genProcessor.processVideoJob(job),
      },
      {
        queueName: QUEUE_NAMES.SHOTSTACK_RENDER,
        concurrency,
        handler: (job) => this.genProcessor.processShotstackRenderJob(job),
      },
      {
        queueName: QUEUE_NAMES.UGC_GENERATION,
        concurrency: Math.max(1, Math.floor(concurrency / 2)),
        handler: (job) => this.genProcessor.processUgcJob(job),
      },
      {
        queueName: QUEUE_NAMES.WEBHOOKS,
        concurrency,
        handler: (job) => this.sysProcessor.processWebhookJob(job),
      },
      {
        queueName: QUEUE_NAMES.NOTIFICATIONS,
        concurrency,
        handler: (job) => this.sysProcessor.processNotificationJob(job),
      },
      {
        queueName: QUEUE_NAMES.BILLING_SYNC,
        concurrency: 2,
        handler: (job) => this.sysProcessor.processBillingSyncJob(job),
      },
      {
        queueName: QUEUE_NAMES.DLQ,
        concurrency: 1,
        handler: (job) => this.sysProcessor.processDeadLetterJob(job),
      },
    ];

    for (const spec of specs) {
      const worker = new Worker(
        spec.queueName,
        async (job) => spec.handler(job),
        {
          connection,
          prefix,
          concurrency: spec.concurrency,
          autorun: true,
        },
      );

      this.attachWorkerEvents(worker, spec.queueName);
      this.workers.push(worker);
    }

    this.logger.info(
      { workerCount: this.workers.length, concurrency },
      'BullMQ workers registered for all generation and system queues',
    );
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled(this.workers.map((w) => w.close()));
  }

  private attachWorkerEvents(worker: Worker, queueName: QueueName): void {
    worker.on('error', (err: Error) => {
      this.logger.warn({ err, queueName }, 'BullMQ worker connection warning');
    });

    worker.on('active', (job: Job) => {
      const bullJobId = String(job.id ?? '');
      void this.queueManager.markQueueRecordStatus(queueName, bullJobId, {
        status: 'active',
        attemptsMade: job.attemptsMade,
        processedAt: new Date(),
      });
    });

    worker.on('completed', (job: Job, result: unknown) => {
      const bullJobId = String(job.id ?? '');
      void this.queueManager.markQueueRecordStatus(queueName, bullJobId, {
        status: 'completed',
        attemptsMade: job.attemptsMade,
        resultJson:
          result && typeof result === 'object' ? (result as Record<string, unknown>) : { result },
        finishedAt: new Date(),
      });
    });

    worker.on('failed', (job: Job | undefined, err: Error) => {
      if (!job) return;
      const bullJobId = String(job.id ?? '');
      const maxAttempts = job.opts.attempts ?? 3;
      const isUnrecoverable = err instanceof UnrecoverableError;
      const isCancelledAbort =
        isUnrecoverable && err.message === JOB_CANCELLED_ERROR_MESSAGE;

      if (isCancelledAbort) {
        void this.queueManager.markQueueRecordStatus(queueName, bullJobId, {
          status: 'failed',
          attemptsMade: job.attemptsMade,
          failedReason: 'Cancelled by user',
          finishedAt: new Date(),
        });
        return;
      }

      const moveToDlq =
        queueName !== QUEUE_NAMES.DLQ &&
        shouldRouteToDeadLetter(job.attemptsMade, maxAttempts, isUnrecoverable);

      if (moveToDlq) {
        const data = (job.data ?? {}) as Record<string, unknown>;
        void this.queueManager.enqueueDeadLetter({
          originalQueue: queueName,
          originalJobId: bullJobId,
          originalJobName: job.name,
          generationJobId:
            typeof data.generationJobId === 'string' ? data.generationJobId : null,
          organizationId:
            typeof data.organizationId === 'string' ? data.organizationId : null,
          failedReason: err.message,
          stacktrace: err.stack?.slice(0, 8000) ?? null,
          attemptsMade: job.attemptsMade,
          payload: redactSensitivePayload(data) as Record<string, unknown>,
          movedAt: new Date().toISOString(),
        });
        return;
      }

      const backoffDelay =
        typeof job.opts.backoff === 'object' && job.opts.backoff?.delay
          ? job.opts.backoff.delay
          : 3000;

      void this.queueManager.markQueueRecordStatus(queueName, bullJobId, {
        status: 'delayed',
        attemptsMade: job.attemptsMade,
        failedReason: err.message,
        stacktrace: err.stack?.slice(0, 8000) ?? null,
        nextRetryAt: computeNextRetryDate(job.attemptsMade, backoffDelay),
      });
    });
  }
}

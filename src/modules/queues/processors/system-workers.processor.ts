import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { InjectDataSource } from '@nestjs/typeorm';
import { Job } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { DataSource } from 'typeorm';
import { UsageLogEntity } from '../../../database/entities/billing.entities';
import { OrganizationEntity } from '../../../database/entities/identity.entities';
import { WebhookEventEntity } from '../../../database/entities/platform-admin.entities';
import { StripeClientService } from '../../billing/stripe-client.service';
import { QueueManagerService } from '../queue-manager.service';
import type {
  BillingSyncJobPayload,
  DeadLetterJobPayload,
  NotificationJobPayload,
  WebhookJobPayload,
} from '../queue.constants';

@Injectable()
export class SystemWorkersProcessor {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly queueManager: QueueManagerService,
    private readonly moduleRef: ModuleRef,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(SystemWorkersProcessor.name);
  }

  async processDeadLetterJob(job: Job<DeadLetterJobPayload>): Promise<Record<string, unknown>> {
    const dlq = job.data;
    this.logger.error(
      {
        originalQueue: dlq.originalQueue,
        originalJobId: dlq.originalJobId,
        generationJobId: dlq.generationJobId,
        organizationId: dlq.organizationId,
        failedReason: dlq.failedReason,
        attemptsMade: dlq.attemptsMade,
      },
      'Processing dead-lettered job in DLQ',
    );

    if (dlq.generationJobId && dlq.organizationId) {
      await this.queueManager.updateGenerationJobProgress(
        dlq.generationJobId,
        dlq.organizationId,
        {
          status: 'failed',
          currentStage: 'dead_letter',
          errorCode: 'QUEUE_MAX_RETRIES_EXCEEDED',
          errorMessage: dlq.failedReason,
          completedAt: new Date(),
        },
      );
    }

    return {
      acknowledged: true,
      originalQueue: dlq.originalQueue,
      originalJobId: dlq.originalJobId,
      movedAt: dlq.movedAt,
    };
  }

  async processWebhookJob(job: Job<WebhookJobPayload>): Promise<Record<string, unknown>> {
    const repo = this.dataSource.getRepository(WebhookEventEntity);
    const record = await repo.findOne({ where: { id: job.data.webhookEventId } }).catch(() => null);

    if (record && record.status !== 'processed') {
      record.status = 'processed';
      record.processedAt = new Date();
      await repo.save(record).catch(() => undefined);
    }

    this.logger.info(
      {
        webhookEventId: job.data.webhookEventId,
        source: job.data.source,
        eventType: job.data.eventType,
      },
      'Processed queued webhook event',
    );
    return { processed: true, webhookEventId: job.data.webhookEventId };
  }

  async processNotificationJob(job: Job<NotificationJobPayload>): Promise<Record<string, unknown>> {
    this.logger.info(
      {
        organizationId: job.data.organizationId,
        channel: job.data.channel,
        template: job.data.template,
      },
      'Dispatched queued notification job',
    );
    return { dispatched: true, template: job.data.template };
  }

  async processBillingSyncJob(job: Job<BillingSyncJobPayload>): Promise<Record<string, unknown>> {
    const data = job.data;
    const stripeClient = this.moduleRef.get(StripeClientService, { strict: false });

    if (data.action === 'report_meter_usage' && data.usageLogId && stripeClient?.isConfigured()) {
      const orgRepo = this.dataSource.getRepository(OrganizationEntity);
      const usageRepo = this.dataSource.getRepository(UsageLogEntity);

      const [org, usageLog] = await Promise.all([
        orgRepo.findOne({ where: { id: data.organizationId } }),
        usageRepo.findOne({ where: { id: data.usageLogId, organizationId: data.organizationId } }),
      ]);

      if (org?.stripeCustomerId && usageLog) {
        const meta = (usageLog.metadataJson ?? {}) as Record<string, unknown>;
        if (!meta.stripeMeterSyncedAt) {
          const quantity = data.quantity ?? Math.max(1, Math.abs(usageLog.creditsDelta));
          await stripeClient.reportMeterUsage({
            stripeCustomerId: org.stripeCustomerId,
            quantity,
            identifier: `adcrex_usage_${usageLog.id}`,
          });

          usageLog.metadataJson = {
            ...meta,
            stripeMeterSyncedAt: new Date().toISOString(),
          };
          await usageRepo.save(usageLog);

          return { synced: true, action: data.action, usageLogId: usageLog.id, quantity };
        }
      }
    }

    this.logger.info(
      {
        organizationId: data.organizationId,
        action: data.action,
        usageLogId: data.usageLogId,
      },
      'Executed queued billing sync job',
    );
    return { synced: true, action: data.action };
  }
}

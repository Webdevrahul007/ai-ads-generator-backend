import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { UsageLogEntity } from '../../database/entities/billing.entities';
import { BrandKitEntity, ProductEntity } from '../../database/entities/brand-commerce.entities';
import { OrganizationEntity, ProjectEntity } from '../../database/entities/identity.entities';
import {
  AssetEntity,
  GeneratedImageEntity,
  GeneratedVideoEntity,
  GenerationJobEntity,
  GenerationVariantEntity,
  RenderEntity,
  UgcJobEntity,
  type JobType,
} from '../../database/entities/media-generation.entities';
import {
  FeatureFlagEntity,
  type ProviderCapability,
} from '../../database/entities/platform-admin.entities';
import { ProviderRegistryService } from '../providers/provider-registry.service';
import { QueueManagerService } from '../queues/queue-manager.service';
import { type BillingSyncJobPayload, QUEUE_NAMES } from '../queues/queue.constants';

export interface ReserveGenerationJobInput {
  organizationId: string;
  userId: string;
  projectId?: string | null;
  brandKitId?: string | null;
  productId?: string | null;
  jobType: JobType;
  capability: ProviderCapability;
  featureFlagKey: string;
  preferredProviderSlug?: string;
  idempotencyKey?: string;
  promptOrScript?: string | null;
  inputPayloadJson?: Record<string, unknown> | null;
  creditsRequired: number;
}

export interface ReserveGenerationJobResult {
  job: GenerationJobEntity;
  deduplicated: boolean;
  resolvedProviderSlug: string;
}

const PAYG_CENT_PER_CREDIT = 12;

@Injectable()
export class GenerationQuotaService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(FeatureFlagEntity)
    private readonly flagRepo: Repository<FeatureFlagEntity>,
    private readonly providerRegistry: ProviderRegistryService,
    private readonly queueManager: QueueManagerService,
  ) {}

  async assertWorkspaceForeignKeys(
    organizationId: string,
    refs: {
      projectId?: string | null;
      brandKitId?: string | null;
      productId?: string | null;
      assetId?: string | null;
      generationJobId?: string | null;
    },
    manager?: { getRepository: DataSource['getRepository'] },
  ): Promise<void> {
    const getRepo = <T extends object>(entity: new () => T): Repository<T> =>
      manager ? manager.getRepository(entity) : this.dataSource.getRepository(entity);

    if (refs.projectId) {
      const project = await getRepo(ProjectEntity).findOne({
        where: { id: refs.projectId, organizationId },
      });
      if (!project) {
        throw new NotFoundException('Project not found in this workspace.');
      }
    }

    if (refs.brandKitId) {
      const brandKit = await getRepo(BrandKitEntity).findOne({
        where: { id: refs.brandKitId, organizationId },
      });
      if (!brandKit) {
        throw new NotFoundException('Brand kit not found in this workspace.');
      }
    }

    if (refs.productId) {
      const product = await getRepo(ProductEntity).findOne({
        where: { id: refs.productId, organizationId },
      });
      if (!product) {
        throw new NotFoundException('Product not found in this workspace.');
      }
    }

    if (refs.assetId) {
      const asset = await getRepo(AssetEntity).findOne({
        where: { id: refs.assetId, organizationId },
      });
      if (!asset) {
        throw new NotFoundException('Asset not found in this workspace.');
      }
    }

    if (refs.generationJobId) {
      const job = await getRepo(GenerationJobEntity).findOne({
        where: { id: refs.generationJobId, organizationId },
      });
      if (!job) {
        throw new NotFoundException('Generation job not found in this workspace.');
      }
    }
  }

  async resolveWorkspaceProduct(
    organizationId: string,
    productId?: string | null,
  ): Promise<ProductEntity | null> {
    if (!productId) return null;
    if (typeof this.dataSource?.getRepository !== 'function') return null;

    const product = await this.dataSource.getRepository(ProductEntity).findOne({
      where: { id: productId, organizationId },
    });
    if (!product) {
      throw new NotFoundException('Product not found in this workspace.');
    }
    return product;
  }

  async assertCapabilitiesAvailable(
    checks: Array<{ capability: ProviderCapability; featureFlagKey: string }>,
  ): Promise<void> {
    for (const check of checks) {
      const flag = await this.flagRepo
        .findOne({ where: { flagKey: check.featureFlagKey } })
        .catch(() => null);
      if (flag && !flag.isEnabled) {
        throw new ForbiddenException(
          `Feature "${check.featureFlagKey}" is currently disabled by administrator.`,
        );
      }
      const enabledProviders = await this.providerRegistry.getEnabledProviders(check.capability);
      if (!enabledProviders.length) {
        throw new ServiceUnavailableException(
          `No enabled AI provider available for capability "${check.capability}".`,
        );
      }
    }
  }

  async assertCanAffordCredits(organizationId: string, creditsRequired: number): Promise<void> {
    const required = Math.max(0, Math.round(creditsRequired));
    if (required === 0 || typeof this.dataSource?.getRepository !== 'function') return;

    const org = await this.dataSource.getRepository(OrganizationEntity).findOne({
      where: { id: organizationId },
    });
    if (!org) {
      throw new NotFoundException('Workspace not found.');
    }
    if (org.creditBalance >= required) return;

    if (!org.paygEnabled) {
      throw new HttpException(
        `Insufficient workspace credits (requires ${required}, available ${org.creditBalance}).`,
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const paygFlag = await this.flagRepo
      .findOne({ where: { flagKey: 'billing.pay_as_you_go' } })
      .catch(() => null);
    if (paygFlag && !paygFlag.isEnabled) {
      throw new HttpException(
        'Pay-As-You-Go overage billing is currently disabled by administrator.',
        HttpStatus.PAYMENT_REQUIRED,
      );
    }
  }

  async reserveAndCreateJob(
    input: ReserveGenerationJobInput,
  ): Promise<ReserveGenerationJobResult> {
    const flag = await this.flagRepo
      .findOne({ where: { flagKey: input.featureFlagKey } })
      .catch(() => null);
    if (flag && !flag.isEnabled) {
      throw new ForbiddenException(
        `Feature "${input.featureFlagKey}" is currently disabled by administrator.`,
      );
    }

    const enabledProviders = await this.providerRegistry.getEnabledProviders(input.capability);
    if (!enabledProviders.length) {
      throw new ServiceUnavailableException(
        `No enabled AI provider available for capability "${input.capability}".`,
      );
    }

    const matchedPreferred = input.preferredProviderSlug
      ? enabledProviders.find((e) => e.provider.slug === input.preferredProviderSlug)
      : undefined;
    const resolvedProviderSlug = matchedPreferred?.provider.slug ?? enabledProviders[0].provider.slug;

    const idempotencyKey = input.idempotencyKey?.trim() || uuidv4();
    const creditsRequired = Math.max(0, Math.round(input.creditsRequired));

    let paygSyncPayload: BillingSyncJobPayload | null = null;

    const result = await this.dataSource.transaction(async (manager) => {
      const jobRepo = manager.getRepository(GenerationJobEntity);
      const orgRepo = manager.getRepository(OrganizationEntity);
      const usageRepo = manager.getRepository(UsageLogEntity);
      const txFlagRepo = manager.getRepository(FeatureFlagEntity);

      const existing = await jobRepo.findOne({
        where: { organizationId: input.organizationId, idempotencyKey },
      });
      if (existing) {
        return {
          job: existing,
          deduplicated: true,
          resolvedProviderSlug: existing.providerSlug,
        };
      }

      await this.assertWorkspaceForeignKeys(
        input.organizationId,
        {
          projectId: input.projectId,
          brandKitId: input.brandKitId,
          productId: input.productId,
        },
        manager,
      );

      const org = await orgRepo
        .createQueryBuilder('org')
        .setLock('pessimistic_write')
        .where('org.id = :orgId', { orgId: input.organizationId })
        .andWhere('org.deleted_at IS NULL')
        .getOne();

      if (!org) {
        throw new NotFoundException('Workspace not found.');
      }

      let balanceAfter = org.creditBalance;
      let billableOverageCents = 0;
      let uncoveredCredits = 0;

      if (creditsRequired > 0) {
        if (org.creditBalance >= creditsRequired) {
          balanceAfter = org.creditBalance - creditsRequired;
          org.creditBalance = balanceAfter;
        } else if (org.paygEnabled) {
          const paygFlag = await txFlagRepo
            .findOne({ where: { flagKey: 'billing.pay_as_you_go' } })
            .catch(() => null);
          if (paygFlag && !paygFlag.isEnabled) {
            throw new HttpException(
              'Pay-As-You-Go overage billing is currently disabled by administrator.',
              HttpStatus.PAYMENT_REQUIRED,
            );
          }

          uncoveredCredits = creditsRequired - Math.max(0, org.creditBalance);
          billableOverageCents = uncoveredCredits * PAYG_CENT_PER_CREDIT;

          const monthStart = new Date();
          monthStart.setUTCDate(1);
          monthStart.setUTCHours(0, 0, 0, 0);

          const mtdRaw = await usageRepo
            .createQueryBuilder('ul')
            .select('COALESCE(SUM(ul.billable_amount_cents), 0)', 'totalCents')
            .where('ul.organization_id = :orgId', { orgId: input.organizationId })
            .andWhere('ul.created_at >= :monthStart', { monthStart })
            .getRawOne<{ totalCents?: string | number }>();

          const mtdOverageCents = Number(mtdRaw?.totalCents ?? 0);
          if (mtdOverageCents + billableOverageCents > org.paygSpendingCapCents) {
            throw new HttpException(
              'Pay-As-You-Go monthly spending cap exceeded for this workspace.',
              HttpStatus.PAYMENT_REQUIRED,
            );
          }

          balanceAfter = 0;
          org.creditBalance = 0;
        } else {
          throw new HttpException(
            `Insufficient workspace credits (requires ${creditsRequired}, available ${org.creditBalance}).`,
            HttpStatus.PAYMENT_REQUIRED,
          );
        }
        org.updatedBy = input.userId;
        await orgRepo.save(org);
      }

      const job = jobRepo.create({
        organizationId: input.organizationId,
        projectId: input.projectId ?? null,
        userId: input.userId,
        brandKitId: input.brandKitId ?? null,
        productId: input.productId ?? null,
        jobType: input.jobType,
        status: 'queued',
        progressPct: 0,
        currentStage: 'queued',
        providerSlug: resolvedProviderSlug,
        fallbackUsed: false,
        idempotencyKey,
        promptOrScript: input.promptOrScript ?? null,
        inputPayloadJson: input.inputPayloadJson ?? null,
        creditsReserved: creditsRequired,
        creditsCharged: creditsRequired,
        createdBy: input.userId,
        updatedBy: input.userId,
      });

      const savedJob = await jobRepo.save(job);

      if (creditsRequired > 0) {
        const savedUsage = await usageRepo.save(
          usageRepo.create({
            organizationId: input.organizationId,
            userId: input.userId,
            generationJobId: savedJob.id,
            providerSlug: resolvedProviderSlug,
            capability: input.capability,
            action: `${input.jobType}_generate`,
            creditsDelta: -creditsRequired,
            balanceAfter,
            billableAmountCents: billableOverageCents,
            unitsConsumed: String(creditsRequired),
            unitType: 'credits',
            metadataJson: {
              idempotencyKey,
              paygOverage: billableOverageCents > 0,
              uncoveredCredits,
            },
            createdBy: input.userId,
            updatedBy: input.userId,
          }),
        );

        if (billableOverageCents > 0 && uncoveredCredits > 0) {
          paygSyncPayload = {
            organizationId: input.organizationId,
            userId: input.userId,
            generationJobId: savedJob.id,
            usageLogId: savedUsage.id,
            action: 'report_meter_usage',
            quantity: uncoveredCredits,
            idempotencyKey: `meter:${savedUsage.id}`,
          };
        }
      }

      return {
        job: savedJob,
        deduplicated: false,
        resolvedProviderSlug,
      };
    });

    if (paygSyncPayload) {
      const payload = paygSyncPayload as BillingSyncJobPayload;
      await this.queueManager
        .enqueue(
          QUEUE_NAMES.BILLING_SYNC,
          'report-meter-usage',
          payload as unknown as Record<string, unknown>,
          {
            organizationId: input.organizationId,
            generationJobId: payload.generationJobId,
            idempotencyKey: payload.idempotencyKey,
          },
        )
        .catch(() => undefined);
    }

    return result;
  }

  async cancelJobAndRefundAtomic(
    organizationId: string,
    generationJobId: string,
    actorUserId: string,
    reason = 'Job cancelled before completion',
  ): Promise<{ job: GenerationJobEntity; refundedCredits: number; newBalance: number }> {
    return this.dataSource.transaction(async (manager) => {
      const jobRepo = manager.getRepository(GenerationJobEntity);
      const variantRepo = manager.getRepository(GenerationVariantEntity);
      const imageRepo = manager.getRepository(GeneratedImageEntity);
      const videoRepo = manager.getRepository(GeneratedVideoEntity);
      const renderRepo = manager.getRepository(RenderEntity);
      const ugcRepo = manager.getRepository(UgcJobEntity);
      const orgRepo = manager.getRepository(OrganizationEntity);
      const usageRepo = manager.getRepository(UsageLogEntity);

      const job = await jobRepo
        .createQueryBuilder('job')
        .setLock('pessimistic_write')
        .where('job.id = :jobId', { jobId: generationJobId })
        .andWhere('job.organization_id = :orgId', { orgId: organizationId })
        .getOne();

      if (!job) {
        throw new NotFoundException('Generation job not found.');
      }

      if (
        job.status === 'completed' ||
        job.status === 'partially_completed' ||
        job.status === 'failed' ||
        job.status === 'cancelled'
      ) {
        throw new BadRequestException(`Cannot cancel job in "${job.status}" status.`);
      }

      const [variants, images, videos, renders, ugcJobs] = await Promise.all([
        variantRepo.find({ where: { generationJobId, organizationId } }),
        imageRepo.find({ where: { generationJobId, organizationId } }),
        videoRepo.find({ where: { generationJobId, organizationId } }),
        renderRepo.find({ where: { generationJobId, organizationId } }),
        ugcRepo.find({ where: { generationJobId, organizationId } }),
      ]);

      if (
        variants.some((v) => v.status === 'completed') ||
        images.length > 0 ||
        videos.some((v) => v.status === 'completed') ||
        renders.some((r) => r.status === 'completed') ||
        ugcJobs.some((u) => u.status === 'completed')
      ) {
        throw new BadRequestException(
          'Cannot cancel job because output artifacts have already been generated.',
        );
      }

      for (const variant of variants) {
        if (variant.status === 'queued' || variant.status === 'processing') {
          variant.status = 'failed';
          variant.errorMessage = 'Cancelled by user';
          variant.updatedBy = actorUserId;
          await variantRepo.save(variant);
        }
      }

      for (const video of videos) {
        if (video.status === 'queued' || video.status === 'processing') {
          video.status = 'failed';
          video.updatedBy = actorUserId;
          await videoRepo.save(video);
        }
      }

      for (const render of renders) {
        if (render.status === 'queued' || render.status === 'processing') {
          render.status = 'failed';
          render.errorMessage = 'Cancelled by user';
          render.updatedBy = actorUserId;
          await renderRepo.save(render);
        }
      }

      for (const ugc of ugcJobs) {
        if (ugc.status === 'queued' || ugc.status === 'processing') {
          ugc.status = 'failed';
          ugc.updatedBy = actorUserId;
          await ugcRepo.save(ugc);
        }
      }

      job.status = 'cancelled';
      job.currentStage = 'cancelled';
      job.completedAt = new Date();
      job.updatedBy = actorUserId;

      let refundedCredits = 0;
      let newBalance = 0;

      if (job.creditsCharged > 0) {
        const org = await orgRepo
          .createQueryBuilder('org')
          .setLock('pessimistic_write')
          .where('org.id = :orgId', { orgId: organizationId })
          .getOne();

        if (org) {
          const originalChargeLog = await usageRepo.findOne({
            where: { organizationId, generationJobId },
            order: { createdAt: 'ASC' },
          });

          refundedCredits = job.creditsCharged;
          org.creditBalance += refundedCredits;
          org.updatedBy = actorUserId;
          await orgRepo.save(org);
          newBalance = org.creditBalance;

          job.creditsCharged = 0;

          await usageRepo.save(
            usageRepo.create({
              organizationId,
              userId: actorUserId,
              generationJobId,
              providerSlug: job.providerSlug,
              capability: job.jobType === 'seo_blog' ? 'llm' : job.jobType,
              action: `${job.jobType}_refund`,
              creditsDelta: refundedCredits,
              balanceAfter: org.creditBalance,
              billableAmountCents: originalChargeLog?.billableAmountCents
                ? -originalChargeLog.billableAmountCents
                : 0,
              unitsConsumed: String(refundedCredits),
              unitType: 'credits',
              metadataJson: { reason },
              createdBy: actorUserId,
              updatedBy: actorUserId,
            }),
          );
        }
      }

      const savedJob = await jobRepo.save(job);
      return { job: savedJob, refundedCredits, newBalance };
    });
  }

  async refundReservedCredits(
    organizationId: string,
    generationJobId: string,
    actorUserId: string,
    reason: string,
  ): Promise<{ refundedCredits: number; newBalance: number }> {
    return this.dataSource.transaction(async (manager) => {
      const jobRepo = manager.getRepository(GenerationJobEntity);
      const orgRepo = manager.getRepository(OrganizationEntity);
      const usageRepo = manager.getRepository(UsageLogEntity);

      const job = await jobRepo
        .createQueryBuilder('job')
        .setLock('pessimistic_write')
        .where('job.id = :jobId', { jobId: generationJobId })
        .andWhere('job.organization_id = :orgId', { orgId: organizationId })
        .getOne();

      if (
        !job ||
        job.creditsCharged <= 0 ||
        (job.status !== 'cancelled' && job.status !== 'failed')
      ) {
        return { refundedCredits: 0, newBalance: 0 };
      }

      const refundAmount = job.creditsCharged;
      const org = await orgRepo
        .createQueryBuilder('org')
        .setLock('pessimistic_write')
        .where('org.id = :orgId', { orgId: organizationId })
        .getOne();
      if (!org) {
        return { refundedCredits: 0, newBalance: 0 };
      }

      const originalChargeLog = await usageRepo.findOne({
        where: { organizationId, generationJobId },
        order: { createdAt: 'ASC' },
      });

      org.creditBalance += refundAmount;
      org.updatedBy = actorUserId;
      await orgRepo.save(org);

      job.creditsCharged = 0;
      job.updatedBy = actorUserId;
      await jobRepo.save(job);

      await usageRepo.save(
        usageRepo.create({
          organizationId,
          userId: actorUserId,
          generationJobId,
          providerSlug: job.providerSlug,
          capability: job.jobType === 'seo_blog' ? 'llm' : job.jobType,
          action: `${job.jobType}_refund`,
          creditsDelta: refundAmount,
          balanceAfter: org.creditBalance,
          billableAmountCents: originalChargeLog?.billableAmountCents
            ? -originalChargeLog.billableAmountCents
            : 0,
          unitsConsumed: String(refundAmount),
          unitType: 'credits',
          metadataJson: { reason },
          createdBy: actorUserId,
          updatedBy: actorUserId,
        }),
      );

      return { refundedCredits: refundAmount, newBalance: org.creditBalance };
    });
  }

  async grantCreditsAtomic(params: {
    organizationId: string;
    credits: number;
    action: string;
    actorUserId?: string | null;
    metadataJson?: Record<string, unknown>;
  }): Promise<{ newBalance: number }> {
    const credits = Math.max(0, Math.round(params.credits));
    if (credits === 0) {
      return { newBalance: 0 };
    }

    return this.dataSource.transaction(async (manager) => {
      const orgRepo = manager.getRepository(OrganizationEntity);
      const usageRepo = manager.getRepository(UsageLogEntity);

      const org = await orgRepo
        .createQueryBuilder('org')
        .setLock('pessimistic_write')
        .where('org.id = :orgId', { orgId: params.organizationId })
        .getOne();

      if (!org) {
        throw new NotFoundException('Workspace not found.');
      }

      org.creditBalance += credits;
      org.updatedBy = params.actorUserId ?? null;
      await orgRepo.save(org);

      await usageRepo.save(
        usageRepo.create({
          organizationId: params.organizationId,
          userId: params.actorUserId ?? null,
          generationJobId: null,
          providerSlug: 'stripe',
          capability: 'export',
          action: params.action,
          creditsDelta: credits,
          balanceAfter: org.creditBalance,
          billableAmountCents: 0,
          unitsConsumed: String(credits),
          unitType: 'credits',
          metadataJson: params.metadataJson ?? null,
          createdBy: params.actorUserId ?? null,
          updatedBy: params.actorUserId ?? null,
        }),
      );

      return { newBalance: org.creditBalance };
    });
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { validateExternalUrl } from '../../common/security/ssrf.util';
import { UgcJobEntity } from '../../database/entities/media-generation.entities';
import { GenerationQuotaService } from '../media-generation/generation-quota.service';
import {
  calculateGenerationCreditCost,
  resolveSafeHttpsUrlOrNull,
} from '../media-generation/studio-helpers.util';
import { QueueManagerService } from '../queues/queue-manager.service';
import { QUEUE_NAMES, type UgcJobPayload } from '../queues/queue.constants';
import { RealtimeBusService } from '../realtime/realtime-bus.service';
import type { GenerateUgcDto } from './dto/ugc-generation.dto';

@Injectable()
export class UgcGenerationService {
  constructor(
    @InjectRepository(UgcJobEntity)
    private readonly ugcRepo: Repository<UgcJobEntity>,
    private readonly quotaService: GenerationQuotaService,
    private readonly queueManager: QueueManagerService,
    private readonly realtimeBus: RealtimeBusService,
  ) {}

  async enqueueGeneration(
    organizationId: string,
    userId: string,
    dto: GenerateUgcDto,
    correlationId?: string,
  ) {
    const product = dto.productId
      ? ((await this.quotaService.resolveWorkspaceProduct?.(organizationId, dto.productId)) ??
        null)
      : null;

    const aspectRatio = dto.aspectRatio ?? '9:16';
    const durationLabel = dto.durationLabel ?? '15s';
    const voiceStyle = dto.voiceStyle ?? 'Natural US';
    const captionStyle = dto.captionStyle ?? 'Bold Pop';

    if (dto.audioAssetId) {
      await this.quotaService.assertWorkspaceForeignKeys(organizationId, {
        assetId: dto.audioAssetId,
      });
    }

    const safeAudioUrl = dto.audioUrl?.trim()
      ? (await validateExternalUrl(dto.audioUrl.trim(), { httpsOnly: true })).toString()
      : null;
    const explicitProductUrl = dto.productUrl?.trim()
      ? (await validateExternalUrl(dto.productUrl.trim(), { httpsOnly: true })).toString()
      : null;
    const safeProductUrl =
      explicitProductUrl ?? (await resolveSafeHttpsUrlOrNull(product?.productUrl));
    const resolvedHookQuote =
      dto.hookQuote?.trim() || (product?.name?.trim() ? `Meet ${product.name.trim()}`.slice(0, 240) : null);

    const creditsRequired = calculateGenerationCreditCost('ugc', { variantCount: 1 });

    const reserved = await this.quotaService.reserveAndCreateJob({
      organizationId,
      userId,
      projectId: dto.projectId,
      brandKitId: dto.brandKitId,
      productId: dto.productId,
      jobType: 'ugc',
      capability: 'ugc',
      featureFlagKey: 'studio.ugc_generation',
      preferredProviderSlug: dto.preferredProviderSlug,
      idempotencyKey: dto.idempotencyKey,
      promptOrScript: dto.scriptText.trim(),
      inputPayloadJson: {
        actorId: dto.actorId,
        actorName: dto.actorName,
        aspectRatio,
        durationLabel,
        voiceStyle,
        captionStyle,
        productUrl: safeProductUrl,
      },
      creditsRequired,
    });

    let ugcEntity = await this.ugcRepo.findOne({
      where: { organizationId, generationJobId: reserved.job.id },
    });

    if (!reserved.deduplicated) {
      const providerSlug = (
        reserved.resolvedProviderSlug === 'creatify' ? 'creatify' : 'heygen'
      ) as 'heygen' | 'creatify';

      ugcEntity = this.ugcRepo.create({
        organizationId,
        projectId: dto.projectId ?? null,
        generationJobId: reserved.job.id,
        brandKitId: dto.brandKitId ?? null,
        providerSlug,
        actorId: dto.actorId.trim(),
        actorName: dto.actorName.trim(),
        scriptText: dto.scriptText.trim(),
        audioAssetId: dto.audioAssetId ?? null,
        aspectRatio,
        durationLabel,
        voiceStyle,
        captionStyle,
        hookQuote: resolvedHookQuote,
        status: 'queued',
        createdBy: userId,
        updatedBy: userId,
      });
      ugcEntity = await this.ugcRepo.save(ugcEntity);

      const payload: UgcJobPayload = {
        organizationId,
        userId,
        generationJobId: reserved.job.id,
        ugcJobId: ugcEntity.id,
        idempotencyKey: reserved.job.idempotencyKey,
        correlationId,
        preferredProviderSlug: providerSlug,
        actorId: dto.actorId.trim(),
        actorName: dto.actorName.trim(),
        scriptText: dto.scriptText.trim(),
        audioUrl: safeAudioUrl,
        aspectRatio,
        durationLabel,
        voiceStyle,
        captionStyle,
        productUrl: safeProductUrl,
        projectId: dto.projectId ?? null,
        brandKitId: dto.brandKitId ?? null,
      };

      await this.queueManager.enqueue(
        QUEUE_NAMES.UGC_GENERATION,
        'generate-ugc',
        payload as unknown as Record<string, unknown>,
        {
          organizationId,
          generationJobId: reserved.job.id,
          idempotencyKey: reserved.job.idempotencyKey,
        },
      );

      await this.realtimeBus.publish({
        event: 'job.progress',
        organizationId,
        generationJobId: reserved.job.id,
        status: 'queued',
        progressPct: 0,
        currentStage: 'queued',
        providerSlug,
      });
    }

    return {
      job: reserved.job,
      ugcJob: ugcEntity,
      deduplicated: reserved.deduplicated,
    };
  }

  async listJobs(organizationId: string, projectId?: string) {
    return this.ugcRepo.find({
      where: projectId ? { organizationId, projectId } : { organizationId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }

  async getJob(organizationId: string, ugcJobId: string) {
    const ugc = await this.ugcRepo.findOne({ where: { id: ugcJobId, organizationId } });
    if (!ugc) throw new NotFoundException('UGC job not found.');
    return ugc;
  }

  async deleteJob(organizationId: string, ugcJobId: string) {
    const ugc = await this.getJob(organizationId, ugcJobId);
    await this.ugcRepo.softRemove(ugc);
    return { success: true };
  }
}

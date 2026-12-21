import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { validateExternalUrl } from '../../common/security/ssrf.util';
import { GeneratedVideoEntity } from '../../database/entities/media-generation.entities';
import { GenerationQuotaService } from '../media-generation/generation-quota.service';
import {
  appendProductContextToPrompt,
  calculateGenerationCreditCost,
  isLikelyImageMediaUrl,
  resolveSafeHttpsUrlOrNull,
} from '../media-generation/studio-helpers.util';
import { QueueManagerService } from '../queues/queue-manager.service';
import { QUEUE_NAMES, type VideoJobPayload } from '../queues/queue.constants';
import { RealtimeBusService } from '../realtime/realtime-bus.service';
import type { GenerateVideoDto } from './dto/video-generation.dto';

@Injectable()
export class VideoGenerationService {
  constructor(
    @InjectRepository(GeneratedVideoEntity)
    private readonly videoRepo: Repository<GeneratedVideoEntity>,
    private readonly quotaService: GenerationQuotaService,
    private readonly queueManager: QueueManagerService,
    private readonly realtimeBus: RealtimeBusService,
  ) {}

  async enqueueGeneration(
    organizationId: string,
    userId: string,
    dto: GenerateVideoDto,
    correlationId?: string,
  ) {
    const product = dto.productId
      ? ((await this.quotaService.resolveWorkspaceProduct?.(organizationId, dto.productId)) ??
        null)
      : null;

    const durationSec = dto.durationSec ?? 15;
    const resolution = dto.resolution ?? '1080p';
    const aspectRatio = dto.aspectRatio ?? '9:16';
    const withAudio = dto.withAudio ?? true;

    const creditsRequired = calculateGenerationCreditCost('video', {
      durationSec,
      resolution,
    });

    const explicitImageUrl = dto.imageUrl?.trim()
      ? (await validateExternalUrl(dto.imageUrl.trim(), { httpsOnly: true })).toString()
      : null;
    const productImageUrl =
      !explicitImageUrl && isLikelyImageMediaUrl(product?.imageUrl)
        ? await resolveSafeHttpsUrlOrNull(product?.imageUrl)
        : null;
    const safeImageUrl = explicitImageUrl ?? productImageUrl;
    const finalPrompt = appendProductContextToPrompt(dto.prompt, product, 2000);

    const reserved = await this.quotaService.reserveAndCreateJob({
      organizationId,
      userId,
      projectId: dto.projectId,
      brandKitId: dto.brandKitId,
      productId: dto.productId,
      jobType: 'video',
      capability: 'video',
      featureFlagKey: 'studio.video_generation',
      preferredProviderSlug: dto.preferredProviderSlug ?? 'fal_ai',
      idempotencyKey: dto.idempotencyKey,
      promptOrScript: finalPrompt,
      inputPayloadJson: {
        durationSec,
        resolution,
        aspectRatio,
        withAudio,
        imageUrl: safeImageUrl,
      },
      creditsRequired,
    });

    let videoEntity = await this.videoRepo.findOne({
      where: { organizationId, generationJobId: reserved.job.id },
    });

    if (!reserved.deduplicated) {
      videoEntity = this.videoRepo.create({
        organizationId,
        projectId: dto.projectId ?? null,
        generationJobId: reserved.job.id,
        brandKitId: dto.brandKitId ?? null,
        providerSlug: reserved.resolvedProviderSlug,
        modelName: 'fal-ai/kling-video/v2/master/text-to-video',
        prompt: finalPrompt,
        durationSec,
        resolution,
        aspectRatio,
        hasAudio: withAudio,
        status: 'queued',
        createdBy: userId,
        updatedBy: userId,
      });
      videoEntity = await this.videoRepo.save(videoEntity);

      const payload: VideoJobPayload = {
        organizationId,
        userId,
        generationJobId: reserved.job.id,
        generatedVideoId: videoEntity.id,
        idempotencyKey: reserved.job.idempotencyKey,
        correlationId,
        preferredProviderSlug: reserved.resolvedProviderSlug,
        prompt: finalPrompt,
        durationSec,
        resolution,
        aspectRatio,
        imageUrl: safeImageUrl,
        withAudio,
        projectId: dto.projectId ?? null,
        brandKitId: dto.brandKitId ?? null,
      };

      await this.queueManager.enqueue(
        QUEUE_NAMES.VIDEO_GENERATION,
        'generate-video',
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
        providerSlug: reserved.resolvedProviderSlug,
      });
    }

    return {
      job: reserved.job,
      video: videoEntity,
      deduplicated: reserved.deduplicated,
    };
  }

  async listVideos(organizationId: string, projectId?: string) {
    return this.videoRepo.find({
      where: projectId ? { organizationId, projectId } : { organizationId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }

  async getVideo(organizationId: string, videoId: string) {
    const video = await this.videoRepo.findOne({ where: { id: videoId, organizationId } });
    if (!video) throw new NotFoundException('Generated video not found.');
    return video;
  }

  async deleteVideo(organizationId: string, videoId: string) {
    const video = await this.getVideo(organizationId, videoId);
    await this.videoRepo.softRemove(video);
    return { success: true };
  }
}

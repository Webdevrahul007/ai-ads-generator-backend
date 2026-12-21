import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { validateExternalUrl } from '../../common/security/ssrf.util';
import {
  GeneratedImageEntity,
  LibraryItemEntity,
} from '../../database/entities/media-generation.entities';
import { GenerationQuotaService } from '../media-generation/generation-quota.service';
import {
  appendProductContextToPrompt,
  calculateGenerationCreditCost,
  isLikelyImageMediaUrl,
  parseAspectRatioDimensions,
  resolveSafeHttpsUrlOrNull,
  sanitizeSvgCanvasLayers,
} from '../media-generation/studio-helpers.util';
import { QueueManagerService } from '../queues/queue-manager.service';
import { type ImageJobPayload, QUEUE_NAMES } from '../queues/queue.constants';
import { RealtimeBusService } from '../realtime/realtime-bus.service';
import type { GenerateImageDto, UpdateImageCanvasDto } from './dto/image-generation.dto';

@Injectable()
export class ImageGenerationService {
  constructor(
    @InjectRepository(GeneratedImageEntity)
    private readonly imageRepo: Repository<GeneratedImageEntity>,
    @InjectRepository(LibraryItemEntity)
    private readonly libraryRepo: Repository<LibraryItemEntity>,
    private readonly quotaService: GenerationQuotaService,
    private readonly queueManager: QueueManagerService,
    private readonly realtimeBus: RealtimeBusService,
  ) {}

  async enqueueGeneration(
    organizationId: string,
    userId: string,
    dto: GenerateImageDto,
    correlationId?: string,
  ) {
    const product = dto.productId
      ? ((await this.quotaService.resolveWorkspaceProduct?.(organizationId, dto.productId)) ??
        null)
      : null;

    const explicitRefUrl = dto.referenceImageUrl?.trim()
      ? (await validateExternalUrl(dto.referenceImageUrl.trim(), { httpsOnly: true })).toString()
      : null;
    const productRefUrl =
      !explicitRefUrl && isLikelyImageMediaUrl(product?.imageUrl)
        ? await resolveSafeHttpsUrlOrNull(product?.imageUrl)
        : null;
    const safeReferenceImageUrl = explicitRefUrl ?? productRefUrl;

    const mode = dto.mode ?? (safeReferenceImageUrl ? 'product_shot' : 'text_to_image');
    const aspectRatio = dto.aspectRatio ?? '1:1';
    const count = dto.count ?? 1;
    const { width, height } = parseAspectRatioDimensions(aspectRatio, 1024);
    const creditsRequired = calculateGenerationCreditCost('image', {
      imageMode: mode,
      count,
    });
    const finalPrompt = appendProductContextToPrompt(dto.prompt, product, 2000);

    const reserved = await this.quotaService.reserveAndCreateJob({
      organizationId,
      userId,
      projectId: dto.projectId,
      brandKitId: dto.brandKitId,
      productId: dto.productId,
      jobType: 'image',
      capability: 'image',
      featureFlagKey: 'studio.image_generation',
      preferredProviderSlug: dto.preferredProviderSlug,
      idempotencyKey: dto.idempotencyKey,
      promptOrScript: finalPrompt,
      inputPayloadJson: {
        mode,
        aspectRatio,
        width,
        height,
        count,
        referenceImageUrl: safeReferenceImageUrl,
        preferredProviderSlug: dto.preferredProviderSlug,
      },
      creditsRequired,
    });

    if (!reserved.deduplicated) {
      const payload: ImageJobPayload = {
        organizationId,
        userId,
        generationJobId: reserved.job.id,
        idempotencyKey: reserved.job.idempotencyKey,
        correlationId,
        preferredProviderSlug: reserved.resolvedProviderSlug,
        prompt: finalPrompt,
        mode,
        aspectRatio,
        width,
        height,
        count,
        referenceImageUrl: safeReferenceImageUrl,
        negativePrompt: dto.negativePrompt ?? null,
        projectId: dto.projectId ?? null,
        brandKitId: dto.brandKitId ?? null,
      };

      await this.queueManager.enqueue(
        QUEUE_NAMES.IMAGE_GENERATION,
        'generate-image',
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
      deduplicated: reserved.deduplicated,
    };
  }

  async listImages(
    organizationId: string,
    filters?: { projectId?: string; mode?: string; favorited?: boolean },
  ) {
    const qb = this.imageRepo
      .createQueryBuilder('img')
      .where('img.organization_id = :organizationId', { organizationId })
      .andWhere('img.deleted_at IS NULL')
      .orderBy('img.created_at', 'DESC')
      .take(100);

    if (filters?.projectId) {
      qb.andWhere('img.project_id = :projectId', { projectId: filters.projectId });
    }
    if (filters?.mode) {
      qb.andWhere('img.mode = :mode', { mode: filters.mode });
    }
    if (filters?.favorited) {
      qb.andWhere('img.is_favorited = :fav', { fav: true });
    }

    return qb.getMany();
  }

  async getImage(organizationId: string, imageId: string) {
    const img = await this.imageRepo.findOne({
      where: { id: imageId, organizationId },
    });
    if (!img) throw new NotFoundException('Generated image not found.');
    return img;
  }

  async updateCanvasLayers(
    organizationId: string,
    imageId: string,
    userId: string,
    dto: UpdateImageCanvasDto,
  ) {
    const img = await this.getImage(organizationId, imageId);
    const sanitized = sanitizeSvgCanvasLayers(dto.svgLayersJson);

    img.svgLayersJson = sanitized as unknown as Record<string, unknown>[];
    if (dto.exportFormat) {
      img.exportFormat = dto.exportFormat;
    }
    img.updatedBy = userId;
    const saved = await this.imageRepo.save(img);

    if (img.generationJobId) {
      await this.libraryRepo
        .update(
          { organizationId, generationJobId: img.generationJobId, itemType: 'image' },
          {
            canvasLayersJson: sanitized as unknown as Record<string, unknown>[],
            updatedBy: userId,
          } as Parameters<Repository<LibraryItemEntity>['update']>[1],
        )
        .catch(() => undefined);
    }

    await this.realtimeBus.publish({
      event: 'canvas.updated',
      organizationId,
      generationJobId: img.generationJobId ?? undefined,
      payload: {
        imageId: img.id,
        layerCount: sanitized.length,
        updatedByUserId: userId,
      },
    });

    return saved;
  }

  async setFavorite(organizationId: string, imageId: string, userId: string, isFavorited: boolean) {
    const img = await this.getImage(organizationId, imageId);
    img.isFavorited = isFavorited;
    img.updatedBy = userId;
    return this.imageRepo.save(img);
  }

  async deleteImage(organizationId: string, imageId: string) {
    const img = await this.getImage(organizationId, imageId);
    await this.imageRepo.softRemove(img);
    return { success: true };
  }
}

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Job, UnrecoverableError } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { Repository } from 'typeorm';
import { safeFetch } from '../../../common/security/ssrf.util';
import {
  AssetEntity,
  GeneratedImageEntity,
  GeneratedVideoEntity,
  GenerationVariantEntity,
  RenderEntity,
  UgcJobEntity,
  type VariantStatus,
} from '../../../database/entities/media-generation.entities';
import type {
  RenderExecutionOutput,
  UgcExecutionOutput,
  VideoGenerationOutput,
} from '../../providers/interfaces/provider-adapter.interface';
import { classifyProviderError } from '../../providers/provider-error.util';
import { ProviderRouterService } from '../../providers/provider-router.service';
import { RealtimeBusService } from '../../realtime/realtime-bus.service';
import { StorageService } from '../../storage/storage.service';
import { sleep } from '../../providers/adapters/adapter-http.util';
import { QueueManagerService } from '../queue-manager.service';
import type {
  ImageJobPayload,
  ShotstackRenderJobPayload,
  UgcJobPayload,
  VideoJobPayload,
} from '../queue.constants';

export const JOB_CANCELLED_ERROR_MESSAGE = 'Generation job was cancelled.';

@Injectable()
export class GenerationWorkersProcessor {
  constructor(
    private readonly router: ProviderRouterService,
    private readonly queueManager: QueueManagerService,
    private readonly storageService: StorageService,
    private readonly realtimeBus: RealtimeBusService,
    @InjectRepository(AssetEntity) private readonly assetRepo: Repository<AssetEntity>,
    @InjectRepository(GenerationVariantEntity)
    private readonly variantRepo: Repository<GenerationVariantEntity>,
    @InjectRepository(GeneratedImageEntity)
    private readonly imageRepo: Repository<GeneratedImageEntity>,
    @InjectRepository(GeneratedVideoEntity)
    private readonly videoRepo: Repository<GeneratedVideoEntity>,
    @InjectRepository(RenderEntity) private readonly renderRepo: Repository<RenderEntity>,
    @InjectRepository(UgcJobEntity) private readonly ugcRepo: Repository<UgcJobEntity>,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(GenerationWorkersProcessor.name);
  }

  private async assertNotCancelled(
    generationJobId: string,
    organizationId: string,
  ): Promise<void> {
    const cancelled = await this.queueManager.isGenerationJobCancelled?.(
      generationJobId,
      organizationId,
    );
    if (cancelled) {
      throw new UnrecoverableError(JOB_CANCELLED_ERROR_MESSAGE);
    }
  }

  async processImageJob(job: Job<ImageJobPayload>): Promise<Record<string, unknown>> {
    const data = job.data;
    await this.assertNotCancelled(data.generationJobId, data.organizationId);

    await this.queueManager.updateGenerationJobProgress(data.generationJobId, data.organizationId, {
      status: 'processing',
      progressPct: 15,
      currentStage: 'generating_images',
      startedAt: new Date(),
    });

    try {
      const result = await this.router.executeWithFailover(
        'image',
        {
          preferredSlug: data.preferredProviderSlug,
          correlationId: data.correlationId,
        },
        async (adapter, ctx) => {
          await this.assertNotCancelled(data.generationJobId, data.organizationId);
          if (!adapter.generateImage) {
            throw new Error(`Adapter "${adapter.slug}" does not support image generation.`);
          }
          return adapter.generateImage(ctx, {
            prompt: data.prompt,
            mode: data.mode,
            aspectRatio: data.aspectRatio,
            width: data.width,
            height: data.height,
            count: data.count,
            referenceImageUrl: data.referenceImageUrl,
            negativePrompt: data.negativePrompt,
          });
        },
      );

      await this.assertNotCancelled(data.generationJobId, data.organizationId);

      await this.queueManager.updateGenerationJobProgress(
        data.generationJobId,
        data.organizationId,
        {
          progressPct: 75,
          currentStage: 'persisting_assets',
          providerSlug: result.providerUsed,
          fallbackUsed: result.fallbackUsed,
        },
      );

      const savedImages: Array<{ id: string; imageUrl: string | null }> = [];
      for (let idx = 0; idx < result.data.images.length; idx += 1) {
        await this.assertNotCancelled(data.generationJobId, data.organizationId);
        const artifact = result.data.images[idx];
        const persisted = await this.persistGeneratedImageArtifact({
          data,
          providerSlug: result.providerUsed,
          modelUsed: result.data.modelUsed,
          index: idx,
          url: artifact.url,
          base64: artifact.base64,
          mimeType: artifact.mimeType,
          width: artifact.width,
          height: artifact.height,
        });
        savedImages.push(persisted);
      }

      await this.assertNotCancelled(data.generationJobId, data.organizationId);

      const summary = {
        providerUsed: result.providerUsed,
        fallbackUsed: result.fallbackUsed,
        imageCount: savedImages.length,
        images: savedImages,
      };

      if (data.variantId) {
        await this.syncVariantCompletion({
          generationJobId: data.generationJobId,
          organizationId: data.organizationId,
          variantId: data.variantId,
          status: 'completed',
          providerSlug: result.providerUsed,
          previewUrl: savedImages[0]?.imageUrl ?? null,
        });
      } else {
        await this.queueManager.updateGenerationJobProgress(
          data.generationJobId,
          data.organizationId,
          {
            status: 'completed',
            progressPct: 100,
            currentStage: 'completed',
            providerSlug: result.providerUsed,
            fallbackUsed: result.fallbackUsed,
            outputSummaryJson: summary,
            completedAt: new Date(),
          },
        );
      }

      return summary;
    } catch (err) {
      if (await this.isCancelledAbort(data.generationJobId, data.organizationId, err)) {
        throw new UnrecoverableError(JOB_CANCELLED_ERROR_MESSAGE);
      }
      if (data.variantId) {
        await this.syncVariantCompletion({
          generationJobId: data.generationJobId,
          organizationId: data.organizationId,
          variantId: data.variantId,
          status: 'failed',
          errorMessage: err instanceof Error ? err.message : 'Image generation failed',
        });
      }
      throw await this.wrapAndReportFailure(data.generationJobId, data.organizationId, err);
    }
  }

  async processVideoJob(job: Job<VideoJobPayload>): Promise<Record<string, unknown>> {
    const data = job.data;
    await this.assertNotCancelled(data.generationJobId, data.organizationId);

    await this.queueManager.updateGenerationJobProgress(data.generationJobId, data.organizationId, {
      status: 'processing',
      progressPct: 10,
      currentStage: 'submitting_video_job',
      startedAt: new Date(),
    });

    try {
      const submitResult = await this.router.executeWithFailover(
        'video',
        {
          preferredSlug: data.preferredProviderSlug,
          correlationId: data.correlationId,
        },
        async (adapter, ctx) => {
          await this.assertNotCancelled(data.generationJobId, data.organizationId);
          if (!adapter.generateVideo) {
            throw new Error(`Adapter "${adapter.slug}" does not support video generation.`);
          }
          const initial = await adapter.generateVideo(ctx, {
            prompt: data.prompt,
            durationSec: data.durationSec,
            resolution: data.resolution,
            aspectRatio: data.aspectRatio,
            imageUrl: data.imageUrl,
            withAudio: data.withAudio,
          });

          return this.pollUntilDone<VideoGenerationOutput>(
            () =>
              adapter.pollVideoStatus
                ? adapter.pollVideoStatus(ctx, initial.externalTaskId, initial.statusUrl)
                : Promise.resolve(initial),
            initial,
            Math.min(ctx.timeoutMs || 180_000, 120_000),
            4000,
            async (pct) => {
              await this.queueManager.updateGenerationJobProgress(
                data.generationJobId,
                data.organizationId,
                {
                  progressPct: pct,
                  currentStage: 'rendering_video',
                  providerSlug: adapter.slug,
                },
              );
            },
            () => this.assertNotCancelled(data.generationJobId, data.organizationId),
          );
        },
      );

      await this.assertNotCancelled(data.generationJobId, data.organizationId);

      const finalOutput = submitResult.data;
      if (data.generatedVideoId) {
        await this.videoRepo.update(
          { id: data.generatedVideoId, organizationId: data.organizationId },
          {
            providerSlug: submitResult.providerUsed,
            modelName: finalOutput.modelUsed,
            videoUrl: finalOutput.videoUrl ?? null,
            thumbnailUrl: finalOutput.thumbnailUrl ?? null,
            status: finalOutput.status === 'completed' ? 'completed' : 'processing',
          },
        );
      }

      const summary = {
        providerUsed: submitResult.providerUsed,
        fallbackUsed: submitResult.fallbackUsed,
        status: finalOutput.status,
        externalTaskId: finalOutput.externalTaskId,
        videoUrl: finalOutput.videoUrl ?? null,
        thumbnailUrl: finalOutput.thumbnailUrl ?? null,
      };

      if (data.variantId) {
        await this.syncVariantCompletion({
          generationJobId: data.generationJobId,
          organizationId: data.organizationId,
          variantId: data.variantId,
          status: finalOutput.status === 'completed' ? 'completed' : 'processing',
          providerSlug: submitResult.providerUsed,
          externalTaskId: finalOutput.externalTaskId,
          previewUrl: finalOutput.thumbnailUrl ?? finalOutput.videoUrl ?? null,
        });
      } else {
        await this.queueManager.updateGenerationJobProgress(
          data.generationJobId,
          data.organizationId,
          {
            status: finalOutput.status === 'completed' ? 'completed' : 'processing',
            progressPct: finalOutput.status === 'completed' ? 100 : 85,
            currentStage: finalOutput.status === 'completed' ? 'completed' : 'awaiting_webhook',
            providerSlug: submitResult.providerUsed,
            fallbackUsed: submitResult.fallbackUsed,
            outputSummaryJson: summary,
            ...(finalOutput.status === 'completed' ? { completedAt: new Date() } : {}),
          },
        );
      }

      return summary;
    } catch (err) {
      if (await this.isCancelledAbort(data.generationJobId, data.organizationId, err)) {
        throw new UnrecoverableError(JOB_CANCELLED_ERROR_MESSAGE);
      }
      if (data.generatedVideoId) {
        await this.videoRepo
          .update({ id: data.generatedVideoId, organizationId: data.organizationId }, { status: 'failed' })
          .catch(() => undefined);
      }
      if (data.variantId) {
        await this.syncVariantCompletion({
          generationJobId: data.generationJobId,
          organizationId: data.organizationId,
          variantId: data.variantId,
          status: 'failed',
          errorMessage: err instanceof Error ? err.message : 'Video generation failed',
        });
      }
      throw await this.wrapAndReportFailure(data.generationJobId, data.organizationId, err);
    }
  }

  async processShotstackRenderJob(
    job: Job<ShotstackRenderJobPayload>,
  ): Promise<Record<string, unknown>> {
    const data = job.data;
    await this.assertNotCancelled(data.generationJobId, data.organizationId);

    await this.queueManager.updateGenerationJobProgress(data.generationJobId, data.organizationId, {
      status: 'processing',
      progressPct: 15,
      currentStage: 'submitting_shotstack_render',
      startedAt: new Date(),
    });

    try {
      const renderResult = await this.router.executeWithFailover(
        'render',
        {
          preferredSlug: data.preferredProviderSlug ?? 'shotstack',
          correlationId: data.correlationId,
        },
        async (adapter, ctx) => {
          await this.assertNotCancelled(data.generationJobId, data.organizationId);
          if (!adapter.submitRender) {
            throw new Error(`Adapter "${adapter.slug}" does not support timeline rendering.`);
          }
          const initial = await adapter.submitRender(ctx, {
            templateId: data.templateId,
            timelineJson: data.timelineJson,
            resolution: data.resolution,
            aspectRatio: data.aspectRatio,
            variantIndex: data.variantIndex,
          });

          return this.pollUntilDone<RenderExecutionOutput>(
            () =>
              adapter.pollRenderStatus
                ? adapter.pollRenderStatus(ctx, initial.externalRenderId)
                : Promise.resolve(initial),
            initial,
            Math.min(ctx.timeoutMs || 180_000, 120_000),
            3500,
            async (pct) => {
              await this.queueManager.updateGenerationJobProgress(
                data.generationJobId,
                data.organizationId,
                {
                  progressPct: pct,
                  currentStage: 'compositing_ad_variant',
                  providerSlug: adapter.slug,
                },
              );
            },
            () => this.assertNotCancelled(data.generationJobId, data.organizationId),
          );
        },
      );

      await this.assertNotCancelled(data.generationJobId, data.organizationId);

      const finalOutput = renderResult.data;
      if (data.renderId) {
        await this.renderRepo.update(
          { id: data.renderId, organizationId: data.organizationId },
          {
            externalRenderId: finalOutput.externalRenderId,
            outputUrl: finalOutput.outputUrl ?? null,
            thumbnailUrl: finalOutput.thumbnailUrl ?? null,
            renderDurationMs: finalOutput.renderDurationMs ?? null,
            status: finalOutput.status === 'completed' ? 'completed' : 'processing',
          },
        );
      }

      const summary = {
        providerUsed: renderResult.providerUsed,
        externalRenderId: finalOutput.externalRenderId,
        outputUrl: finalOutput.outputUrl ?? null,
        thumbnailUrl: finalOutput.thumbnailUrl ?? null,
        status: finalOutput.status,
      };

      if (data.variantId) {
        await this.syncVariantCompletion({
          generationJobId: data.generationJobId,
          organizationId: data.organizationId,
          variantId: data.variantId,
          status: finalOutput.status === 'completed' ? 'completed' : 'processing',
          providerSlug: renderResult.providerUsed,
          externalTaskId: finalOutput.externalRenderId,
          previewUrl: finalOutput.thumbnailUrl ?? finalOutput.outputUrl ?? null,
        });
      } else {
        await this.queueManager.updateGenerationJobProgress(
          data.generationJobId,
          data.organizationId,
          {
            status: finalOutput.status === 'completed' ? 'completed' : 'processing',
            progressPct: finalOutput.status === 'completed' ? 100 : 85,
            currentStage: finalOutput.status === 'completed' ? 'completed' : 'awaiting_webhook',
            providerSlug: renderResult.providerUsed,
            outputSummaryJson: summary,
            ...(finalOutput.status === 'completed' ? { completedAt: new Date() } : {}),
          },
        );
      }

      return summary;
    } catch (err) {
      if (await this.isCancelledAbort(data.generationJobId, data.organizationId, err)) {
        throw new UnrecoverableError(JOB_CANCELLED_ERROR_MESSAGE);
      }
      if (data.renderId) {
        await this.renderRepo
          .update(
            { id: data.renderId, organizationId: data.organizationId },
            { status: 'failed', errorMessage: err instanceof Error ? err.message : 'Render failed' },
          )
          .catch(() => undefined);
      }
      if (data.variantId) {
        await this.syncVariantCompletion({
          generationJobId: data.generationJobId,
          organizationId: data.organizationId,
          variantId: data.variantId,
          status: 'failed',
          errorMessage: err instanceof Error ? err.message : 'Render failed',
        });
      }
      throw await this.wrapAndReportFailure(data.generationJobId, data.organizationId, err);
    }
  }

  async processUgcJob(job: Job<UgcJobPayload>): Promise<Record<string, unknown>> {
    const data = job.data;
    await this.assertNotCancelled(data.generationJobId, data.organizationId);

    await this.queueManager.updateGenerationJobProgress(data.generationJobId, data.organizationId, {
      status: 'processing',
      progressPct: 15,
      currentStage: 'submitting_ugc_actor',
      startedAt: new Date(),
    });

    try {
      const ugcResult = await this.router.executeWithFailover(
        'ugc',
        {
          preferredSlug: data.preferredProviderSlug,
          correlationId: data.correlationId,
        },
        async (adapter, ctx) => {
          await this.assertNotCancelled(data.generationJobId, data.organizationId);
          if (!adapter.createUgcVideo) {
            throw new Error(`Adapter "${adapter.slug}" does not support UGC generation.`);
          }
          const initial = await adapter.createUgcVideo(ctx, {
            actorId: data.actorId,
            actorName: data.actorName,
            scriptText: data.scriptText,
            audioUrl: data.audioUrl,
            aspectRatio: data.aspectRatio,
            durationLabel: data.durationLabel,
            voiceStyle: data.voiceStyle,
            captionStyle: data.captionStyle,
            productUrl: data.productUrl,
          });

          return this.pollUntilDone<UgcExecutionOutput>(
            () =>
              adapter.pollUgcStatus
                ? adapter.pollUgcStatus(ctx, initial.externalJobId)
                : Promise.resolve(initial),
            initial,
            Math.min(ctx.timeoutMs || 240_000, 120_000),
            4500,
            async (pct) => {
              await this.queueManager.updateGenerationJobProgress(
                data.generationJobId,
                data.organizationId,
                {
                  progressPct: pct,
                  currentStage: 'lip_sync_rendering',
                  providerSlug: adapter.slug,
                },
              );
            },
            () => this.assertNotCancelled(data.generationJobId, data.organizationId),
          );
        },
      );

      await this.assertNotCancelled(data.generationJobId, data.organizationId);

      const finalOutput = ugcResult.data;
      if (data.ugcJobId) {
        await this.ugcRepo.update(
          { id: data.ugcJobId, organizationId: data.organizationId },
          {
            providerSlug: ugcResult.providerUsed as 'heygen' | 'creatify',
            externalJobId: finalOutput.externalJobId,
            videoUrl: finalOutput.videoUrl ?? null,
            thumbnailUrl: finalOutput.thumbnailUrl ?? null,
            status: finalOutput.status === 'completed' ? 'completed' : 'processing',
          },
        );
      }

      const summary = {
        providerUsed: ugcResult.providerUsed,
        fallbackUsed: ugcResult.fallbackUsed,
        externalJobId: finalOutput.externalJobId,
        videoUrl: finalOutput.videoUrl ?? null,
        thumbnailUrl: finalOutput.thumbnailUrl ?? null,
        status: finalOutput.status,
      };

      if (data.variantId) {
        await this.syncVariantCompletion({
          generationJobId: data.generationJobId,
          organizationId: data.organizationId,
          variantId: data.variantId,
          status: finalOutput.status === 'completed' ? 'completed' : 'processing',
          providerSlug: ugcResult.providerUsed,
          externalTaskId: finalOutput.externalJobId,
          previewUrl: finalOutput.thumbnailUrl ?? finalOutput.videoUrl ?? null,
        });
      } else {
        await this.queueManager.updateGenerationJobProgress(
          data.generationJobId,
          data.organizationId,
          {
            status: finalOutput.status === 'completed' ? 'completed' : 'processing',
            progressPct: finalOutput.status === 'completed' ? 100 : 85,
            currentStage: finalOutput.status === 'completed' ? 'completed' : 'awaiting_webhook',
            providerSlug: ugcResult.providerUsed,
            fallbackUsed: ugcResult.fallbackUsed,
            outputSummaryJson: summary,
            ...(finalOutput.status === 'completed' ? { completedAt: new Date() } : {}),
          },
        );
      }

      return summary;
    } catch (err) {
      if (await this.isCancelledAbort(data.generationJobId, data.organizationId, err)) {
        throw new UnrecoverableError(JOB_CANCELLED_ERROR_MESSAGE);
      }
      if (data.ugcJobId) {
        await this.ugcRepo
          .update({ id: data.ugcJobId, organizationId: data.organizationId }, { status: 'failed' })
          .catch(() => undefined);
      }
      if (data.variantId) {
        await this.syncVariantCompletion({
          generationJobId: data.generationJobId,
          organizationId: data.organizationId,
          variantId: data.variantId,
          status: 'failed',
          errorMessage: err instanceof Error ? err.message : 'UGC generation failed',
        });
      }
      throw await this.wrapAndReportFailure(data.generationJobId, data.organizationId, err);
    }
  }

  private async syncVariantCompletion(params: {
    generationJobId: string;
    organizationId: string;
    variantId: string;
    status: VariantStatus;
    providerSlug?: string;
    externalTaskId?: string | null;
    previewUrl?: string | null;
    errorMessage?: string | null;
  }): Promise<void> {
    if (
      await this.queueManager.isGenerationJobCancelled?.(
        params.generationJobId,
        params.organizationId,
      )
    ) {
      return;
    }

    await this.variantRepo
      .update(
        { id: params.variantId, organizationId: params.organizationId },
        {
          status: params.status,
          ...(params.providerSlug ? { providerSlug: params.providerSlug } : {}),
          ...(params.externalTaskId !== undefined ? { externalTaskId: params.externalTaskId } : {}),
          ...(params.previewUrl !== undefined ? { previewUrl: params.previewUrl } : {}),
          ...(params.errorMessage !== undefined ? { errorMessage: params.errorMessage } : {}),
        },
      )
      .catch(() => undefined);

    await this.realtimeBus.publish({
      event: 'variant.progress',
      organizationId: params.organizationId,
      generationJobId: params.generationJobId,
      variantId: params.variantId,
      status: params.status,
      providerSlug: params.providerSlug,
      errorMessage: params.errorMessage ?? null,
    });

    const allVariants = await this.variantRepo
      .find({ where: { generationJobId: params.generationJobId, organizationId: params.organizationId } })
      .catch(() => []);
    if (!allVariants.length) return;

    const completedCount = allVariants.filter((v) => v.status === 'completed').length;
    const failedCount = allVariants.filter((v) => v.status === 'failed').length;
    const finishedCount = completedCount + failedCount;
    const progressPct = Math.round((finishedCount / allVariants.length) * 100);

    if (finishedCount === allVariants.length) {
      const parentStatus = completedCount > 0 ? 'completed' : 'failed';
      await this.queueManager.updateGenerationJobProgress(
        params.generationJobId,
        params.organizationId,
        {
          status: parentStatus,
          progressPct: 100,
          currentStage: parentStatus,
          completedAt: new Date(),
        },
      );
    } else if (completedCount > 0) {
      await this.queueManager.updateGenerationJobProgress(
        params.generationJobId,
        params.organizationId,
        {
          status: 'partially_completed',
          progressPct,
          currentStage: `variants_completed_${completedCount}_of_${allVariants.length}`,
        },
      );
    }
  }

  private async pollUntilDone<T extends { status: string }>(
    pollFn: () => Promise<T>,
    initial: T,
    maxWaitMs: number,
    intervalMs: number,
    onProgress: (pct: number) => Promise<void>,
    checkCancelled?: () => Promise<void>,
  ): Promise<T> {
    if (checkCancelled) {
      await checkCancelled();
    }
    if (initial.status === 'completed' || initial.status === 'failed') {
      return initial;
    }

    const start = Date.now();
    let current = initial;
    let tick = 0;

    while (Date.now() - start < maxWaitMs) {
      await sleep(intervalMs);
      if (checkCancelled) {
        await checkCancelled();
      }
      tick += 1;
      current = await pollFn();
      if (checkCancelled) {
        await checkCancelled();
      }
      if (current.status === 'completed' || current.status === 'failed') {
        return current;
      }
      const pct = Math.min(80, 25 + tick * 8);
      await onProgress(pct);
    }

    return current;
  }

  private async persistGeneratedImageArtifact(params: {
    data: ImageJobPayload;
    providerSlug: string;
    modelUsed: string;
    index: number;
    url?: string;
    base64?: string;
    mimeType: string;
    width: number;
    height: number;
  }): Promise<{ id: string; imageUrl: string | null }> {
    let publicUrl = params.url ?? null;
    let assetId: string | null = null;

    try {
      let buffer: Buffer | null = null;
      if (params.base64) {
        buffer = Buffer.from(params.base64, 'base64');
      } else if (params.url) {
        const res = await safeFetch(params.url, { httpsOnly: true, timeoutMs: 12_000 });
        if (res.ok) {
          buffer = Buffer.from(await res.arrayBuffer());
        }
      }

      if (buffer && buffer.byteLength > 0) {
        await this.assertNotCancelled(
          params.data.generationJobId,
          params.data.organizationId,
        );
        const storageMeta = this.storageService.getStorageSummary();
        const uploaded = await this.storageService.uploadBuffer({
          organizationId: params.data.organizationId,
          assetType: 'image',
          filename: `gen-${params.data.generationJobId}-${params.index}.png`,
          mimeType: params.mimeType || 'image/png',
          buffer,
        });

        publicUrl = uploaded.publicUrl;
        const asset = this.assetRepo.create({
          organizationId: params.data.organizationId,
          projectId: params.data.projectId ?? null,
          uploadedByUserId: params.data.userId ?? null,
          assetType: 'image',
          source: 'generated',
          storageProvider: storageMeta.provider,
          bucket: uploaded.bucket,
          objectKey: uploaded.objectKey,
          publicUrl: uploaded.publicUrl,
          mimeType: uploaded.mimeType,
          byteSize: String(uploaded.byteSize),
          sha256: uploaded.sha256,
          width: params.width,
          height: params.height,
        });
        const savedAsset = await this.assetRepo.save(asset);
        assetId = savedAsset.id;
      }
    } catch (err) {
      if (
        err instanceof UnrecoverableError &&
        err.message === JOB_CANCELLED_ERROR_MESSAGE
      ) {
        throw err;
      }
      this.logger.warn(
        { err, generationJobId: params.data.generationJobId },
        'Generated image storage upload skipped; retaining remote URL if present',
      );
    }

    await this.assertNotCancelled(
      params.data.generationJobId,
      params.data.organizationId,
    );

    const imageEntity = this.imageRepo.create({
      organizationId: params.data.organizationId,
      projectId: params.data.projectId ?? null,
      generationJobId: params.data.generationJobId,
      brandKitId: params.data.brandKitId ?? null,
      assetId,
      mode: params.data.mode,
      providerSlug: params.providerSlug,
      modelName: params.modelUsed,
      prompt: params.data.prompt,
      aspectRatio: params.data.aspectRatio,
      width: params.width,
      height: params.height,
      imageUrl: publicUrl,
      exportFormat: 'png',
    });

    const saved = await this.imageRepo.save(imageEntity);
    return { id: saved.id, imageUrl: saved.imageUrl };
  }

  private async isCancelledAbort(
    generationJobId: string,
    organizationId: string,
    err: unknown,
  ): Promise<boolean> {
    if (err instanceof UnrecoverableError && err.message === JOB_CANCELLED_ERROR_MESSAGE) {
      return true;
    }
    return Boolean(
      await this.queueManager.isGenerationJobCancelled?.(generationJobId, organizationId),
    );
  }

  private async wrapAndReportFailure(
    generationJobId: string,
    organizationId: string,
    err: unknown,
  ): Promise<Error> {
    if (await this.isCancelledAbort(generationJobId, organizationId, err)) {
      return new UnrecoverableError(JOB_CANCELLED_ERROR_MESSAGE);
    }

    const classified = classifyProviderError(err);
    await this.queueManager.updateGenerationJobProgress(generationJobId, organizationId, {
      currentStage: 'retrying_or_failed',
      errorCode: classified.code,
      errorMessage: classified.message,
    });

    if (!classified.retryable) {
      return new UnrecoverableError(classified.message);
    }
    return err instanceof Error ? err : new Error(classified.message);
  }
}

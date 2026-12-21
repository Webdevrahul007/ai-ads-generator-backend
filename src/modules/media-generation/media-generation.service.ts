import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { safeFetch, validateExternalUrl } from '../../common/security/ssrf.util';
import { BrandKitEntity, ProductEntity } from '../../database/entities/brand-commerce.entities';
import {
  AssetEntity,
  GenerationJobEntity,
  GenerationVariantEntity,
  RenderEntity,
  UgcJobEntity,
} from '../../database/entities/media-generation.entities';
import { QueueManagerService } from '../queues/queue-manager.service';
import {
  type ImageJobPayload,
  QUEUE_NAMES,
  type ShotstackRenderJobPayload,
  type UgcJobPayload,
  type VideoJobPayload,
} from '../queues/queue.constants';
import { RealtimeBusService } from '../realtime/realtime-bus.service';
import {
  buildSafeContentDisposition,
  sanitizeFilename,
  StorageService,
} from '../storage/storage.service';
import { extractProductMetadataFromHtml } from '../workspaces/html-metadata.util';
import type {
  GenerateAdsFromProductUrlDto,
  OrchestrateFourVariantsDto,
  PresignAssetUploadDto,
  SubmitShotstackRenderDto,
} from './dto/media-generation.dto';
import { GenerationQuotaService } from './generation-quota.service';
import {
  buildDefaultShotstackTimeline,
  buildFourVariantSpecs,
  buildProductBrief,
  calculateGenerationCreditCost,
  isLikelyImageMediaUrl,
  parseAspectRatioDimensions,
  resolveSafeHttpsUrlOrNull,
} from './studio-helpers.util';

@Injectable()
export class MediaGenerationService {
  constructor(
    @InjectRepository(GenerationJobEntity)
    private readonly jobRepo: Repository<GenerationJobEntity>,
    @InjectRepository(GenerationVariantEntity)
    private readonly variantRepo: Repository<GenerationVariantEntity>,
    @InjectRepository(RenderEntity)
    private readonly renderRepo: Repository<RenderEntity>,
    @InjectRepository(UgcJobEntity)
    private readonly ugcRepo: Repository<UgcJobEntity>,
    @InjectRepository(AssetEntity)
    private readonly assetRepo: Repository<AssetEntity>,
    @InjectRepository(BrandKitEntity)
    private readonly brandKitRepo: Repository<BrandKitEntity>,
    @InjectRepository(ProductEntity)
    private readonly productRepo: Repository<ProductEntity>,
    private readonly quotaService: GenerationQuotaService,
    private readonly queueManager: QueueManagerService,
    private readonly realtimeBus: RealtimeBusService,
    private readonly storageService: StorageService,
  ) {}

  async orchestrateFourVariants(
    organizationId: string,
    userId: string,
    dto: OrchestrateFourVariantsDto,
    correlationId?: string,
  ) {
    const brandKit = dto.brandKitId
      ? await this.brandKitRepo.findOne({ where: { id: dto.brandKitId, organizationId } })
      : null;
    if (dto.brandKitId && !brandKit) {
      throw new NotFoundException('Brand kit not found in this workspace.');
    }
    const product = dto.productId
      ? await this.productRepo.findOne({ where: { id: dto.productId, organizationId } })
      : null;
    if (dto.productId && !product) {
      throw new NotFoundException('Product not found in this workspace.');
    }

    const safeSourceMediaUrl = dto.sourceMediaUrl?.trim()
      ? (await validateExternalUrl(dto.sourceMediaUrl.trim(), { httpsOnly: true })).toString()
      : undefined;
    const safeProductImageUrl = isLikelyImageMediaUrl(product?.imageUrl)
      ? await resolveSafeHttpsUrlOrNull(product?.imageUrl)
      : null;
    const safeProductUrl = await resolveSafeHttpsUrlOrNull(product?.productUrl);
    const safeBrandLogoUrl = isLikelyImageMediaUrl(brandKit?.logoUrl)
      ? await resolveSafeHttpsUrlOrNull(brandKit?.logoUrl)
      : null;
    const referenceImageUrl =
      (safeSourceMediaUrl && isLikelyImageMediaUrl(safeSourceMediaUrl)
        ? safeSourceMediaUrl
        : null) ?? safeProductImageUrl;

    const aspectRatio = dto.aspectRatio ?? '9:16';
    const specs = buildFourVariantSpecs({
      productName: product?.name,
      productDescription: product?.description,
      brandName: brandKit?.name,
      basePromptOrScript: dto.briefPrompt,
      voiceTone: brandKit?.voiceTone,
      styleBlueprint: dto.styleBlueprint ?? null,
    });

    const capability = dto.mode;
    const featureFlagKey = this.resolveModeFeatureFlagKey(dto.mode);

    const creditsRequired =
      dto.mode === 'image'
        ? calculateGenerationCreditCost('image', { count: 4 })
        : dto.mode === 'video'
          ? calculateGenerationCreditCost('video', { durationSec: 6, resolution: '1080p' }) * 4
          : calculateGenerationCreditCost(dto.mode, { variantCount: 4 });

    const reserved = await this.quotaService.reserveAndCreateJob({
      organizationId,
      userId,
      projectId: dto.projectId,
      brandKitId: dto.brandKitId,
      productId: dto.productId,
      jobType: dto.mode,
      capability,
      featureFlagKey,
      preferredProviderSlug: dto.preferredProviderSlug,
      idempotencyKey: dto.idempotencyKey,
      promptOrScript: dto.briefPrompt.trim(),
      inputPayloadJson: {
        orchestratedVariants: 4,
        mode: dto.mode,
        aspectRatio,
        templateId: dto.templateId ?? null,
        styleStrategy: dto.styleBlueprint?.strategy ?? null,
        pitchAngle: dto.styleBlueprint?.pitchAngle ?? null,
      },
      creditsRequired,
    });

    if (reserved.deduplicated) {
      const existingVariants = await this.variantRepo.find({
        where: { generationJobId: reserved.job.id, organizationId },
        order: { variantIndex: 'ASC' },
      });
      return {
        job: reserved.job,
        variants: existingVariants,
        deduplicated: true,
      };
    }

    const savedVariants: GenerationVariantEntity[] = [];
    for (const spec of specs) {
      if (await this.queueManager.isGenerationJobCancelled?.(reserved.job.id, organizationId)) {
        break;
      }

      const variant = await this.variantRepo.save(
        this.variantRepo.create({
          generationJobId: reserved.job.id,
          organizationId,
          variantIndex: spec.variantIndex,
          title: spec.title,
          status: 'queued',
          providerSlug: reserved.resolvedProviderSlug,
          aspectRatio,
          durationLabel: dto.mode === 'image' ? null : '15s',
          metadataJson: {
            angleKey: spec.angleKey,
            hookQuote: spec.hookQuote,
            ctaLabel: spec.ctaLabel,
          },
          createdBy: userId,
          updatedBy: userId,
        }),
      );
      savedVariants.push(variant);

      await this.dispatchVariantJob({
        mode: dto.mode,
        organizationId,
        userId,
        generationJobId: reserved.job.id,
        variant,
        spec,
        aspectRatio,
        preferredProviderSlug: reserved.resolvedProviderSlug,
        actorId: dto.actorId ?? 'default-creator',
        actorName: dto.actorName ?? 'Studio Creator',
        sourceMediaUrl:
          safeSourceMediaUrl ??
          safeProductImageUrl ??
          safeBrandLogoUrl ??
          'https://cdn.adcrex.io/assets/sample-product.mp4',
        referenceImageUrl,
        productUrl: safeProductUrl,
        templateId: dto.templateId ?? 'ugc-split-hook-v1',
        brandKit,
        projectId: dto.projectId ?? null,
        correlationId,
      });
    }

    if (!(await this.queueManager.isGenerationJobCancelled?.(reserved.job.id, organizationId))) {
      await this.realtimeBus.publish({
        event: 'job.progress',
        organizationId,
        generationJobId: reserved.job.id,
        status: 'queued',
        progressPct: 0,
        currentStage: 'orchestrated_4_variants',
        providerSlug: reserved.resolvedProviderSlug,
      });
    }

    return {
      job: reserved.job,
      variants: savedVariants,
      deduplicated: false,
    };
  }

  async generateAdsFromProductUrl(
    organizationId: string,
    userId: string,
    dto: GenerateAdsFromProductUrlDto,
    correlationId?: string,
  ) {
    const requestedModes: Array<'image' | 'video' | 'ugc' | 'render'> = dto.modes?.length
      ? Array.from(new Set(dto.modes))
      : ['image', 'video', 'ugc'];

    await this.quotaService.assertWorkspaceForeignKeys(organizationId, {
      projectId: dto.projectId,
      brandKitId: dto.brandKitId,
    });

    await this.quotaService.assertCapabilitiesAvailable?.(
      requestedModes.map((mode) => ({
        capability: mode,
        featureFlagKey: this.resolveModeFeatureFlagKey(mode),
      })),
    );

    const totalCreditsRequired = requestedModes.reduce(
      (sum, mode) => sum + this.calculateOrchestratedModeCredits(mode),
      0,
    );
    await this.quotaService.assertCanAffordCredits?.(organizationId, totalCreditsRequired);

    const validatedProductUrl = (
      await validateExternalUrl(dto.url, { httpsOnly: true })
    ).toString();

    const response = await safeFetch(validatedProductUrl, {
      httpsOnly: true,
      timeoutMs: 8000,
      headers: {
        'User-Agent': 'AdCrexProductImporter/1.0',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!response.ok) {
      throw new BadRequestException(`Failed to fetch product page (HTTP ${response.status}).`);
    }

    const html = (await response.text()).slice(0, 512_000);
    const meta = extractProductMetadataFromHtml(html, validatedProductUrl);
    const safeImageUrl = await resolveSafeHttpsUrlOrNull(meta.imageUrl);

    const product = await this.productRepo.save(
      this.productRepo.create({
        organizationId,
        brandKitId: dto.brandKitId ?? null,
        name: meta.name,
        brand: meta.brand,
        priceDisplay: meta.priceDisplay,
        priceCents: meta.priceCents,
        currency: meta.currency,
        category: 'General',
        source: 'URL Import',
        inStock: true,
        description: meta.description || null,
        imageUrl: safeImageUrl,
        productUrl: validatedProductUrl,
        createdBy: userId,
        updatedBy: userId,
      }),
    );

    const briefPrompt = buildProductBrief(product, dto.briefPrompt, 2000);
    const jobs: Array<{
      mode: 'image' | 'video' | 'ugc' | 'render';
      job: GenerationJobEntity;
      variants: GenerationVariantEntity[];
      deduplicated: boolean;
    }> = [];

    for (const mode of requestedModes) {
      const modeIdempotencyKey = dto.idempotencyKey?.trim()
        ? `${dto.idempotencyKey.trim()}:${mode}`
        : undefined;

      const result = await this.orchestrateFourVariants(
        organizationId,
        userId,
        {
          mode,
          briefPrompt,
          aspectRatio: dto.aspectRatio ?? '9:16',
          projectId: dto.projectId,
          brandKitId: dto.brandKitId,
          productId: product.id,
          actorId: dto.actorId,
          actorName: dto.actorName,
          sourceMediaUrl: safeImageUrl ?? undefined,
          templateId: dto.templateId,
          idempotencyKey: modeIdempotencyKey,
        },
        correlationId,
      );

      jobs.push({
        mode,
        job: result.job,
        variants: result.variants,
        deduplicated: result.deduplicated,
      });
    }

    return {
      product,
      modes: requestedModes,
      jobs,
    };
  }

  async submitShotstackRender(
    organizationId: string,
    userId: string,
    dto: SubmitShotstackRenderDto,
    correlationId?: string,
  ) {
    const variantCount = dto.variantCount ?? 1;
    const resolution = dto.resolution ?? '1080p';
    const aspectRatio = dto.aspectRatio ?? '9:16';

    if (!dto.timelineJson && !dto.sourceMediaUrl) {
      throw new BadRequestException(
        'Provide either a custom timelineJson or sourceMediaUrl to render.',
      );
    }

    const safeSourceMediaUrl = dto.sourceMediaUrl?.trim()
      ? (await validateExternalUrl(dto.sourceMediaUrl.trim(), { httpsOnly: true })).toString()
      : undefined;

    if (dto.timelineJson) {
      await this.validateTimelineExternalUrls(dto.timelineJson);
    }

    const brandKit = dto.brandKitId
      ? await this.brandKitRepo.findOne({ where: { id: dto.brandKitId, organizationId } })
      : null;
    if (dto.brandKitId && !brandKit) {
      throw new NotFoundException('Brand kit not found in this workspace.');
    }

    const creditsRequired = calculateGenerationCreditCost('render', { variantCount });
    const reserved = await this.quotaService.reserveAndCreateJob({
      organizationId,
      userId,
      projectId: dto.projectId,
      brandKitId: dto.brandKitId,
      jobType: 'render',
      capability: 'render',
      featureFlagKey: 'studio.shotstack_variants',
      preferredProviderSlug: 'shotstack',
      idempotencyKey: dto.idempotencyKey,
      promptOrScript: dto.headline ?? `Shotstack render (${variantCount} variants)`,
      inputPayloadJson: {
        templateId: dto.templateId ?? null,
        variantCount,
        resolution,
        aspectRatio,
      },
      creditsRequired,
    });

    if (reserved.deduplicated) {
      const renders = await this.renderRepo.find({
        where: { generationJobId: reserved.job.id, organizationId },
      });
      return { job: reserved.job, renders, deduplicated: true };
    }

    const renders: RenderEntity[] = [];
    for (let idx = 0; idx < variantCount; idx += 1) {
      if (await this.queueManager.isGenerationJobCancelled?.(reserved.job.id, organizationId)) {
        break;
      }
      const timeline =
        dto.timelineJson ??
        buildDefaultShotstackTimeline({
          sourceMediaUrl: safeSourceMediaUrl!,
          headline:
            variantCount > 1
              ? `${dto.headline || 'Featured Drop'} — Variant ${idx + 1}`
              : dto.headline || 'Featured Drop',
          ctaLabel: dto.ctaLabel || 'Shop Now',
          primaryColor: brandKit?.primaryColor,
          secondaryColor: brandKit?.secondaryColor,
        });

      const render = await this.renderRepo.save(
        this.renderRepo.create({
          organizationId,
          projectId: dto.projectId ?? null,
          generationJobId: reserved.job.id,
          providerSlug: 'shotstack',
          templateId: dto.templateId ?? null,
          variantCount,
          resolution,
          aspectRatio,
          timelineJson: timeline,
          status: 'queued',
          createdBy: userId,
          updatedBy: userId,
        }),
      );
      renders.push(render);

      const payload: ShotstackRenderJobPayload = {
        organizationId,
        userId,
        generationJobId: reserved.job.id,
        renderId: render.id,
        idempotencyKey: `${reserved.job.idempotencyKey}_v${idx}`,
        correlationId,
        preferredProviderSlug: 'shotstack',
        templateId: dto.templateId ?? null,
        timelineJson: timeline,
        resolution,
        aspectRatio,
        variantIndex: idx,
        projectId: dto.projectId ?? null,
      };

      await this.queueManager.enqueue(
        QUEUE_NAMES.SHOTSTACK_RENDER,
        'render-shotstack',
        payload as unknown as Record<string, unknown>,
        {
          organizationId,
          generationJobId: reserved.job.id,
          idempotencyKey: `${reserved.job.idempotencyKey}_v${idx}`,
        },
      );
    }

    return {
      job: reserved.job,
      renders,
      deduplicated: false,
    };
  }

  async listGenerationJobs(organizationId: string, jobType?: string) {
    return this.jobRepo.find({
      where: jobType
        ? { organizationId, jobType: jobType as GenerationJobEntity['jobType'] }
        : { organizationId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  async getGenerationJobDetail(organizationId: string, jobId: string) {
    const job = await this.jobRepo.findOne({ where: { id: jobId, organizationId } });
    if (!job) throw new NotFoundException('Generation job not found.');

    const variants = await this.variantRepo.find({
      where: { generationJobId: job.id, organizationId },
      order: { variantIndex: 'ASC' },
    });

    return { job, variants };
  }

  async cancelGenerationJob(organizationId: string, jobId: string, actorUserId: string) {
    const { job } = await this.quotaService.cancelJobAndRefundAtomic(
      organizationId,
      jobId,
      actorUserId,
      'Job cancelled before completion',
    );

    await this.queueManager.cancelGenerationQueueJobs?.(job.id, organizationId);

    await this.realtimeBus.publish({
      event: 'job.progress',
      organizationId,
      generationJobId: job.id,
      status: 'cancelled',
      progressPct: job.progressPct,
      currentStage: 'cancelled',
      providerSlug: job.providerSlug,
    });

    return job;
  }

  // --- Workspace Assets ---

  async presignAndRegisterAsset(
    organizationId: string,
    userId: string,
    dto: PresignAssetUploadDto,
  ) {
    if (dto.projectId) {
      await this.quotaService.assertWorkspaceForeignKeys(organizationId, {
        projectId: dto.projectId,
      });
    }

    const normalizedMime = dto.mimeType.trim().toLowerCase();
    const presigned = await this.storageService.getPresignedUploadUrl({
      organizationId,
      assetType: dto.assetType,
      filename: dto.filename,
      mimeType: normalizedMime,
      byteSize: dto.byteSize,
    });

    const summary = this.storageService.getStorageSummary();
    const asset = await this.assetRepo.save(
      this.assetRepo.create({
        organizationId,
        projectId: dto.projectId ?? null,
        uploadedByUserId: userId,
        assetType: dto.assetType,
        source: 'upload',
        storageProvider: summary.provider,
        bucket: presigned.bucket,
        objectKey: presigned.objectKey,
        publicUrl: null,
        mimeType: normalizedMime,
        byteSize: String(dto.byteSize),
        sha256: null,
        metadataJson: {
          uploadStatus: 'pending',
          originalFilename: sanitizeFilename(dto.filename),
          declaredByteSize: dto.byteSize,
          declaredMimeType: normalizedMime,
        },
        createdBy: userId,
        updatedBy: userId,
      }),
    );

    return {
      asset,
      uploadUrl: presigned.uploadUrl,
      expiresInSec: presigned.expiresInSec,
      requiresConfirmation: true,
    };
  }

  async confirmAssetUpload(organizationId: string, assetId: string, userId: string) {
    const asset = await this.assetRepo.findOne({ where: { id: assetId, organizationId } });
    if (!asset) {
      throw new NotFoundException('Asset not found.');
    }

    if (asset.source !== 'upload' || asset.metadataJson?.uploadStatus === 'verified') {
      return { asset, verified: true };
    }

    const declaredByteSize =
      typeof asset.metadataJson?.declaredByteSize === 'number'
        ? asset.metadataJson.declaredByteSize
        : Number(asset.byteSize) || undefined;
    const filename =
      typeof asset.metadataJson?.originalFilename === 'string'
        ? asset.metadataJson.originalFilename
        : undefined;

    try {
      const verified = await this.storageService.confirmPresignedUpload({
        organizationId,
        objectKey: asset.objectKey,
        expectedMimeType: asset.mimeType,
        expectedByteSize: declaredByteSize,
        filename,
      });

      asset.sha256 = verified.sha256;
      asset.byteSize = String(verified.byteSize);
      asset.publicUrl = verified.publicUrl;
      asset.updatedBy = userId;
      asset.metadataJson = {
        ...(asset.metadataJson ?? {}),
        uploadStatus: 'verified',
        verifiedAt: new Date().toISOString(),
      };

      const saved = await this.assetRepo.save(asset);
      return { asset: saved, verified: true };
    } catch (err) {
      if (err instanceof BadRequestException) {
        asset.metadataJson = {
          ...(asset.metadataJson ?? {}),
          uploadStatus: 'rejected',
          rejectedReason: err.message,
        };
        asset.publicUrl = null;
        await this.assetRepo.softRemove(asset).catch(() => undefined);
      }
      throw err;
    }
  }

  async getAssetDownloadUrl(organizationId: string, assetId: string) {
    const asset = await this.assetRepo.findOne({ where: { id: assetId, organizationId } });
    if (!asset) {
      throw new NotFoundException('Asset not found.');
    }
    if (asset.source === 'upload' && asset.metadataJson?.uploadStatus !== 'verified') {
      throw new BadRequestException('Uploaded asset must be confirmed and verified before serving.');
    }

    const filename =
      typeof asset.metadataJson?.originalFilename === 'string'
        ? asset.metadataJson.originalFilename
        : undefined;

    const downloadUrl = await this.storageService.getPresignedDownloadUrl(
      asset.objectKey,
      undefined,
      {
        mimeType: asset.mimeType,
        filename,
        organizationId,
      },
    );

    return {
      assetId: asset.id,
      mimeType: asset.mimeType,
      disposition: buildSafeContentDisposition(asset.mimeType, filename ?? asset.objectKey),
      downloadUrl,
    };
  }

  async listAssets(organizationId: string, assetType?: string) {
    return this.assetRepo.find({
      where: assetType
        ? { organizationId, assetType: assetType as AssetEntity['assetType'] }
        : { organizationId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }

  async deleteAsset(organizationId: string, assetId: string) {
    const asset = await this.assetRepo.findOne({ where: { id: assetId, organizationId } });
    if (!asset) throw new NotFoundException('Asset not found.');
    await this.assetRepo.softRemove(asset);
    await this.storageService.deleteObject(asset.objectKey, organizationId).catch(() => undefined);
    return { success: true };
  }

  private resolveModeFeatureFlagKey(mode: 'ugc' | 'render' | 'video' | 'image'): string {
    return mode === 'ugc'
      ? 'studio.ugc_generation'
      : mode === 'render'
        ? 'studio.shotstack_variants'
        : mode === 'video'
          ? 'studio.video_generation'
          : 'studio.image_generation';
  }

  private calculateOrchestratedModeCredits(mode: 'ugc' | 'render' | 'video' | 'image'): number {
    return mode === 'image'
      ? calculateGenerationCreditCost('image', { count: 4 })
      : mode === 'video'
        ? calculateGenerationCreditCost('video', { durationSec: 6, resolution: '1080p' }) * 4
        : calculateGenerationCreditCost(mode, { variantCount: 4 });
  }

  private async dispatchVariantJob(params: {
    mode: 'ugc' | 'render' | 'video' | 'image';
    organizationId: string;
    userId: string;
    generationJobId: string;
    variant: GenerationVariantEntity;
    spec: ReturnType<typeof buildFourVariantSpecs>[number];
    aspectRatio: '9:16' | '16:9' | '1:1' | '4:5';
    preferredProviderSlug: string;
    actorId: string;
    actorName: string;
    sourceMediaUrl: string;
    referenceImageUrl: string | null;
    productUrl: string | null;
    templateId: string;
    brandKit: BrandKitEntity | null;
    projectId: string | null;
    correlationId?: string;
  }) {
    const variantKey = `${params.generationJobId}_v${params.variant.variantIndex}`;

    if (params.mode === 'image') {
      const dims = parseAspectRatioDimensions(params.aspectRatio, 1024);
      const payload: ImageJobPayload = {
        organizationId: params.organizationId,
        userId: params.userId,
        generationJobId: params.generationJobId,
        variantId: params.variant.id,
        idempotencyKey: variantKey,
        correlationId: params.correlationId,
        preferredProviderSlug: params.preferredProviderSlug,
        prompt: params.spec.prompt,
        mode: params.referenceImageUrl ? 'product_shot' : 'text_to_image',
        aspectRatio: params.aspectRatio,
        width: dims.width,
        height: dims.height,
        count: 1,
        referenceImageUrl: params.referenceImageUrl,
        projectId: params.projectId,
        brandKitId: params.brandKit?.id ?? null,
      };
      await this.queueManager.enqueue(
        QUEUE_NAMES.IMAGE_GENERATION,
        'generate-image-variant',
        payload as unknown as Record<string, unknown>,
        {
          organizationId: params.organizationId,
          generationJobId: params.generationJobId,
          idempotencyKey: variantKey,
        },
      );
      return;
    }

    if (params.mode === 'video') {
      const payload: VideoJobPayload = {
        organizationId: params.organizationId,
        userId: params.userId,
        generationJobId: params.generationJobId,
        variantId: params.variant.id,
        idempotencyKey: variantKey,
        correlationId: params.correlationId,
        preferredProviderSlug: params.preferredProviderSlug,
        prompt: params.spec.prompt,
        durationSec: 6,
        resolution: '1080p',
        aspectRatio: params.aspectRatio,
        imageUrl: params.referenceImageUrl,
        withAudio: true,
        projectId: params.projectId,
        brandKitId: params.brandKit?.id ?? null,
      };
      await this.queueManager.enqueue(
        QUEUE_NAMES.VIDEO_GENERATION,
        'generate-video-variant',
        payload as unknown as Record<string, unknown>,
        {
          organizationId: params.organizationId,
          generationJobId: params.generationJobId,
          idempotencyKey: variantKey,
        },
      );
      return;
    }

    if (params.mode === 'ugc') {
      const ugcSlug = (params.preferredProviderSlug === 'creatify' ? 'creatify' : 'heygen') as
        | 'heygen'
        | 'creatify';
      const ugcRow = await this.ugcRepo.save(
        this.ugcRepo.create({
          organizationId: params.organizationId,
          projectId: params.projectId,
          generationJobId: params.generationJobId,
          brandKitId: params.brandKit?.id ?? null,
          providerSlug: ugcSlug,
          actorId: params.actorId,
          actorName: params.actorName,
          scriptText: params.spec.scriptText,
          aspectRatio: params.aspectRatio,
          durationLabel: '15s',
          voiceStyle: 'Natural US',
          captionStyle: 'Bold Pop',
          hookQuote: params.spec.hookQuote,
          status: 'queued',
          createdBy: params.userId,
          updatedBy: params.userId,
        }),
      );

      const payload: UgcJobPayload = {
        organizationId: params.organizationId,
        userId: params.userId,
        generationJobId: params.generationJobId,
        variantId: params.variant.id,
        ugcJobId: ugcRow.id,
        idempotencyKey: variantKey,
        correlationId: params.correlationId,
        preferredProviderSlug: ugcSlug,
        actorId: params.actorId,
        actorName: params.actorName,
        scriptText: params.spec.scriptText,
        aspectRatio: params.aspectRatio,
        durationLabel: '15s',
        voiceStyle: 'Natural US',
        captionStyle: 'Bold Pop',
        productUrl: params.productUrl,
        projectId: params.projectId,
        brandKitId: params.brandKit?.id ?? null,
      };

      await this.queueManager.enqueue(
        QUEUE_NAMES.UGC_GENERATION,
        'generate-ugc-variant',
        payload as unknown as Record<string, unknown>,
        {
          organizationId: params.organizationId,
          generationJobId: params.generationJobId,
          idempotencyKey: variantKey,
        },
      );
      return;
    }

    // Shotstack multi-variant timeline render
    const timelineJson = buildDefaultShotstackTimeline({
      sourceMediaUrl: params.sourceMediaUrl,
      headline: params.spec.hookQuote,
      ctaLabel: params.spec.ctaLabel,
      primaryColor: params.brandKit?.primaryColor,
      secondaryColor: params.brandKit?.secondaryColor,
    });

    const renderRow = await this.renderRepo.save(
      this.renderRepo.create({
        organizationId: params.organizationId,
        projectId: params.projectId,
        generationJobId: params.generationJobId,
        providerSlug: 'shotstack',
        templateId: params.templateId,
        variantCount: 4,
        resolution: '1080p',
        aspectRatio: params.aspectRatio,
        timelineJson,
        status: 'queued',
        createdBy: params.userId,
        updatedBy: params.userId,
      }),
    );

    const payload: ShotstackRenderJobPayload = {
      organizationId: params.organizationId,
      userId: params.userId,
      generationJobId: params.generationJobId,
      variantId: params.variant.id,
      renderId: renderRow.id,
      idempotencyKey: variantKey,
      correlationId: params.correlationId,
      preferredProviderSlug: 'shotstack',
      templateId: params.templateId,
      timelineJson,
      resolution: '1080p',
      aspectRatio: params.aspectRatio,
      variantIndex: params.variant.variantIndex,
      projectId: params.projectId,
    };

    await this.queueManager.enqueue(
      QUEUE_NAMES.SHOTSTACK_RENDER,
      'render-shotstack-variant',
      payload as unknown as Record<string, unknown>,
      {
        organizationId: params.organizationId,
        generationJobId: params.generationJobId,
        idempotencyKey: variantKey,
      },
    );
  }

  private async validateTimelineExternalUrls(node: unknown, depth = 0): Promise<void> {
    if (depth > 8 || node == null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) {
        await this.validateTimelineExternalUrls(item, depth + 1);
      }
      return;
    }

    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (typeof value === 'string') {
        const lower = key.toLowerCase();
        if (lower === 'src' || lower === 'url' || lower.endsWith('url')) {
          if (value.trim()) {
            await validateExternalUrl(value.trim(), { httpsOnly: true });
          }
        }
      } else if (typeof value === 'object' && value !== null) {
        await this.validateTimelineExternalUrls(value, depth + 1);
      }
    }
  }
}

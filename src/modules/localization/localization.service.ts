import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { GeminiIntelligenceService } from '../../common/ai/gemini-intelligence.service';
import { validateExternalUrl } from '../../common/security/ssrf.util';
import { BrandKitEntity } from '../../database/entities/brand-commerce.entities';
import {
  LocalizationJobEntity,
  type LocalizationJobStatus,
} from '../../database/entities/localization.entities';
import {
  LibraryItemEntity,
  UgcJobEntity,
} from '../../database/entities/media-generation.entities';
import { GenerationQuotaService } from '../media-generation/generation-quota.service';
import { calculateGenerationCreditCost } from '../media-generation/studio-helpers.util';
import { HeyGenAdapter } from '../providers/adapters/heygen.adapter';
import { ProviderRegistryService } from '../providers/provider-registry.service';
import { QueueManagerService } from '../queues/queue-manager.service';
import { QUEUE_NAMES, type UgcJobPayload } from '../queues/queue.constants';
import type { LocalizeAdBatchDto } from './dto/localization.dto';

@Injectable()
export class LocalizationService {
  constructor(
    @InjectRepository(LocalizationJobEntity)
    private readonly jobRepo: Repository<LocalizationJobEntity>,
    @InjectRepository(BrandKitEntity)
    private readonly brandKitRepo: Repository<BrandKitEntity>,
    @InjectRepository(LibraryItemEntity)
    private readonly libraryRepo: Repository<LibraryItemEntity>,
    @InjectRepository(UgcJobEntity)
    private readonly ugcRepo: Repository<UgcJobEntity>,
    private readonly quotaService: GenerationQuotaService,
    private readonly geminiService: GeminiIntelligenceService,
    private readonly providerRegistry: ProviderRegistryService,
    private readonly heyGenAdapter: HeyGenAdapter,
    private readonly queueManager: QueueManagerService,
  ) {}

  async localizeBatch(
    organizationId: string,
    userId: string,
    dto: LocalizeAdBatchDto,
    correlationId?: string,
  ) {
    if (!dto.targets?.length) {
      throw new BadRequestException('At least one target locale/language is required.');
    }

    if (dto.projectId || dto.brandKitId || dto.productId) {
      await this.quotaService.assertWorkspaceForeignKeys(organizationId, {
        projectId: dto.projectId,
        brandKitId: dto.brandKitId,
        productId: dto.productId,
      });
    }

    const brandKit = dto.brandKitId
      ? await this.brandKitRepo.findOne({ where: { id: dto.brandKitId, organizationId } })
      : null;

    const product = dto.productId
      ? ((await this.quotaService.resolveWorkspaceProduct?.(organizationId, dto.productId)) ??
        null)
      : null;

    let resolvedVideoUrl: string | null = dto.sourceVideoUrl?.trim() || null;

    if (dto.sourceLibraryItemId) {
      const libraryItem = await this.libraryRepo.findOne({
        where: { id: dto.sourceLibraryItemId, organizationId },
      });
      if (!libraryItem) {
        throw new NotFoundException('Source library item not found in this workspace.');
      }
      if (!resolvedVideoUrl && libraryItem.mediaUrl) {
        resolvedVideoUrl = libraryItem.mediaUrl;
      }
    }

    if (dto.sourceUgcJobId) {
      const ugcJob = await this.ugcRepo.findOne({
        where: { id: dto.sourceUgcJobId, organizationId },
      });
      if (!ugcJob) {
        throw new NotFoundException('Source UGC job not found in this workspace.');
      }
      if (!resolvedVideoUrl && ugcJob.videoUrl) {
        resolvedVideoUrl = ugcJob.videoUrl;
      }
    }

    const safeVideoUrl = resolvedVideoUrl
      ? (await validateExternalUrl(resolvedVideoUrl, { httpsOnly: true })).toString()
      : null;

    if (dto.enableLipSync && !safeVideoUrl) {
      throw new BadRequestException(
        'enableLipSync requires sourceVideoUrl, or a sourceLibraryItemId/sourceUgcJobId with a video URL.',
      );
    }

    if (dto.generateLocalizedUgc && (!dto.actorId?.trim() || !dto.actorName?.trim())) {
      throw new BadRequestException(
        'generateLocalizedUgc requires both actorId and actorName.',
      );
    }

    const sourceLanguage = dto.sourceLanguage?.trim() || 'en-US';
    const sourcePriceDisplay = dto.sourcePriceDisplay?.trim() || product?.priceDisplay || null;

    const { translations, modelUsed } = await this.geminiService.localizeAdCopyBatch({
      sourceLanguage,
      sourceScript: dto.sourceScript.trim(),
      sourceHook: dto.sourceHook?.trim() || null,
      sourceCta: dto.sourceCta?.trim() || null,
      sourcePriceDisplay,
      productName: product?.name ?? null,
      brandName: brandKit?.name ?? null,
      targets: dto.targets,
    });

    if (!translations.length) {
      throw new BadRequestException('Localization did not return any translated variants.');
    }

    const batchId = uuidv4();
    const heyGenCtx =
      dto.enableLipSync && safeVideoUrl
        ? await this.resolveHeyGenContext(correlationId)
        : null;

    const savedJobs: LocalizationJobEntity[] = [];

    for (const variant of translations) {
      const localizedScript = variant.localizedScript || dto.sourceScript.trim();

      let job = await this.jobRepo.save(
        this.jobRepo.create({
          organizationId,
          userId,
          projectId: dto.projectId ?? null,
          brandKitId: dto.brandKitId ?? null,
          sourceLibraryItemId: dto.sourceLibraryItemId ?? null,
          sourceUgcJobId: dto.sourceUgcJobId ?? null,
          generationJobId: null,
          batchId,
          sourceLanguage,
          targetLanguage: variant.targetLanguage,
          targetLocale: variant.targetLocale,
          targetCurrency: variant.targetCurrency,
          sourceScript: dto.sourceScript.trim(),
          localizedScript,
          localizedHook: variant.localizedHook,
          localizedCta: variant.localizedCta,
          localizedPriceDisplay: variant.localizedPriceDisplay,
          sourceVideoUrl: safeVideoUrl,
          dubbedVideoUrl: null,
          dubbingProviderSlug: 'script_only',
          lipSyncEnabled: false,
          externalProviderJobId: null,
          status: 'completed',
          errorMessage: null,
          metadataJson: {
            modelUsed,
          },
          createdBy: userId,
          updatedBy: userId,
        }),
      );

      // Optional HeyGen lip-sync dubbing
      if (dto.enableLipSync && safeVideoUrl) {
        if (!heyGenCtx) {
          job.errorMessage =
            'Lip-sync dubbing skipped: HeyGen provider is not enabled or HEYGEN_API_KEY is missing. Localized script saved.';
          job.updatedBy = userId;
          job = await this.jobRepo.save(job);
        } else {
          try {
            const dubbing = await this.heyGenAdapter.translateVideoWithLipSync(heyGenCtx, {
              videoUrl: safeVideoUrl,
              outputLanguage: variant.targetLanguage,
              title: `${brandKit?.name || product?.name || 'Ad'} (${variant.targetLocale})`,
              speakerNum: dto.speakerNum,
            });
            job.dubbingProviderSlug = 'heygen';
            job.lipSyncEnabled = true;
            job.externalProviderJobId = dubbing.externalJobId;
            job.status = dubbing.status;
            job.dubbedVideoUrl = dubbing.dubbedVideoUrl ?? null;
            job.metadataJson = {
              ...(job.metadataJson ?? {}),
              heygenSubmit: dubbing.rawMetadata ?? null,
            };
            job.updatedBy = userId;
            job = await this.jobRepo.save(job);
          } catch (err) {
            job.lipSyncEnabled = false;
            job.errorMessage = `Lip-sync dubbing failed: ${err instanceof Error ? err.message : 'Unknown error'}. Localized script saved.`;
            job.updatedBy = userId;
            job = await this.jobRepo.save(job);
          }
        }
      }

      // Optional localized UGC avatar generation
      if (dto.generateLocalizedUgc && dto.actorId?.trim() && dto.actorName?.trim()) {
        const aspectRatio = dto.aspectRatio ?? '9:16';
        const scopedKey = dto.idempotencyKey?.trim()
          ? `${dto.idempotencyKey.trim()}:${variant.targetLocale}`
          : undefined;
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
          preferredProviderSlug: 'heygen',
          idempotencyKey: scopedKey,
          promptOrScript: localizedScript,
          inputPayloadJson: {
            localizationJobId: job.id,
            batchId,
            targetLocale: variant.targetLocale,
            targetLanguage: variant.targetLanguage,
            actorId: dto.actorId.trim(),
            actorName: dto.actorName.trim(),
            aspectRatio,
          },
          creditsRequired,
        });

        if (!reserved.deduplicated) {
          const providerSlug = (
            reserved.resolvedProviderSlug === 'creatify' ? 'creatify' : 'heygen'
          ) as 'heygen' | 'creatify';

          const ugcEntity = await this.ugcRepo.save(
            this.ugcRepo.create({
              organizationId,
              projectId: dto.projectId ?? null,
              generationJobId: reserved.job.id,
              brandKitId: dto.brandKitId ?? null,
              providerSlug,
              actorId: dto.actorId.trim(),
              actorName: dto.actorName.trim(),
              scriptText: localizedScript.slice(0, 500),
              aspectRatio,
              durationLabel: '15s',
              voiceStyle: variant.targetLanguage,
              captionStyle: 'Bold Pop',
              hookQuote: variant.localizedHook,
              status: 'queued',
              createdBy: userId,
              updatedBy: userId,
            }),
          );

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
            scriptText: localizedScript,
            aspectRatio,
            durationLabel: '15s',
            voiceStyle: variant.targetLanguage,
            captionStyle: 'Bold Pop',
            projectId: dto.projectId ?? null,
            brandKitId: dto.brandKitId ?? null,
          };

          await this.queueManager.enqueue(
            QUEUE_NAMES.UGC_GENERATION,
            'generate-localized-ugc',
            payload as unknown as Record<string, unknown>,
            {
              organizationId,
              generationJobId: reserved.job.id,
              idempotencyKey: reserved.job.idempotencyKey,
            },
          );
        }

        job.generationJobId = reserved.job.id;
        job.updatedBy = userId;
        job = await this.jobRepo.save(job);
      }

      savedJobs.push(job);
    }

    return {
      batchId,
      modelUsed,
      sourceLanguage,
      totalTargets: savedJobs.length,
      jobs: savedJobs,
    };
  }

  async listJobs(
    organizationId: string,
    filters?: { batchId?: string; status?: LocalizationJobStatus; locale?: string },
  ) {
    const where: Record<string, unknown> = { organizationId };
    if (filters?.batchId) where.batchId = filters.batchId;
    if (filters?.status) where.status = filters.status;
    if (filters?.locale) where.targetLocale = filters.locale;

    return this.jobRepo.find({
      where,
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }

  async getJob(organizationId: string, jobId: string): Promise<LocalizationJobEntity> {
    const job = await this.jobRepo.findOne({ where: { id: jobId, organizationId } });
    if (!job) {
      throw new NotFoundException('Localization job not found in this workspace.');
    }
    return job;
  }

  async refreshJobStatus(
    organizationId: string,
    jobId: string,
    userId: string,
    correlationId?: string,
  ): Promise<LocalizationJobEntity> {
    const job = await this.getJob(organizationId, jobId);

    if (
      job.dubbingProviderSlug !== 'heygen' ||
      !job.externalProviderJobId ||
      job.status === 'completed' ||
      job.status === 'failed'
    ) {
      return job;
    }

    const heyGenCtx = await this.resolveHeyGenContext(correlationId);
    if (!heyGenCtx) {
      throw new BadRequestException(
        'HeyGen provider is not enabled or HEYGEN_API_KEY is missing.',
      );
    }

    const polled = await this.heyGenAdapter.pollVideoTranslateStatus(
      heyGenCtx,
      job.externalProviderJobId,
    );

    job.status = polled.status;
    if (polled.dubbedVideoUrl) {
      job.dubbedVideoUrl = polled.dubbedVideoUrl;
    }
    if (polled.errorMessage) {
      job.errorMessage = polled.errorMessage;
    }
    job.metadataJson = {
      ...(job.metadataJson ?? {}),
      lastPoll: polled.rawMetadata ?? null,
    };
    job.updatedBy = userId;

    return this.jobRepo.save(job);
  }

  async deleteJob(organizationId: string, jobId: string) {
    const job = await this.getJob(organizationId, jobId);
    await this.jobRepo.softRemove(job);
    return { deleted: true, id: jobId };
  }

  private async resolveHeyGenContext(correlationId?: string) {
    const enabled = await this.providerRegistry.getEnabledProviders('ugc');
    const heyGenEntry = enabled.find((e) => e.provider.slug === 'heygen');
    if (!heyGenEntry) {
      return null;
    }
    const ctx = await this.providerRegistry.resolveExecutionContext(heyGenEntry, correlationId);
    if (!ctx.apiKey?.trim()) {
      return null;
    }
    return ctx;
  }
}

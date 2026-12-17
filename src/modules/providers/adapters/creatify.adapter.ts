import { Injectable } from '@nestjs/common';
import type { VariantStatus } from '../../../database/entities/media-generation.entities';
import type {
  BaseProviderAdapter,
  ProviderExecutionContext,
  UgcExecutionOutput,
  UgcGenerationInput,
} from '../interfaces/provider-adapter.interface';
import { ProviderExecutionError } from '../provider-error.util';
import { assertApiKey, normalizeBaseUrl, providerFetchJson } from './adapter-http.util';

interface CreatifyJobResponse {
  id: string;
  status?: 'pending' | 'in_queue' | 'running' | 'done' | 'failed' | 'rejected';
  video_output?: string;
  video_thumbnail?: string;
  failed_reason?: string;
}

const DEFAULT_BASE_URL = 'https://api.creatify.ai/api';

@Injectable()
export class CreatifyAdapter implements BaseProviderAdapter {
  readonly slug = 'creatify';
  readonly capability = 'ugc' as const;

  async createUgcVideo(
    ctx: ProviderExecutionContext,
    input: UgcGenerationInput,
  ): Promise<UgcExecutionOutput> {
    const { apiId, apiKey } = this.assertCredentials(ctx);
    const baseUrl = normalizeBaseUrl(ctx.provider.baseUrl, DEFAULT_BASE_URL);
    const defaults = (ctx.settings['render_defaults'] ?? {}) as { modelVersion?: string };

    const useLinkToVideo = Boolean(input.productUrl && !input.scriptText.trim());
    const endpoint = useLinkToVideo ? `${baseUrl}/links_to_videos/` : `${baseUrl}/lipsyncs/`;

    const body = useLinkToVideo
      ? {
          link: input.productUrl,
          aspect_ratio: this.mapAspectRatio(input.aspectRatio),
          target_platform: 'tiktok',
          model_version: defaults.modelVersion || 'standard',
          ...(input.webhookUrl ? { webhook_url: input.webhookUrl } : {}),
        }
      : {
          text: input.scriptText,
          creator: input.actorId,
          aspect_ratio: this.mapAspectRatio(input.aspectRatio),
          model_version: defaults.modelVersion || 'standard',
          caption_style: input.captionStyle,
          ...(input.audioUrl ? { audio_url: input.audioUrl } : {}),
          ...(input.webhookUrl ? { webhook_url: input.webhookUrl } : {}),
        };

    const res = await providerFetchJson<CreatifyJobResponse>(ctx, endpoint, {
      method: 'POST',
      headers: {
        'X-API-ID': apiId,
        'X-API-KEY': apiKey,
      },
      body,
    });

    if (!res.id) {
      throw new ProviderExecutionError(
        this.slug,
        'CREATIFY_INVALID_SUBMIT',
        'Creatify did not return a job ID.',
        { retryable: true, shouldTripCircuit: true },
      );
    }

    return {
      status: 'queued',
      externalJobId: res.id,
      rawMetadata: { ...res },
    };
  }

  async pollUgcStatus(
    ctx: ProviderExecutionContext,
    externalJobId: string,
  ): Promise<UgcExecutionOutput> {
    const { apiId, apiKey } = this.assertCredentials(ctx);
    const baseUrl = normalizeBaseUrl(ctx.provider.baseUrl, DEFAULT_BASE_URL);
    const endpoint = `${baseUrl}/lipsyncs/${encodeURIComponent(externalJobId)}/`;

    const res = await providerFetchJson<CreatifyJobResponse>(ctx, endpoint, {
      method: 'GET',
      headers: {
        'X-API-ID': apiId,
        'X-API-KEY': apiKey,
      },
    });

    const status: VariantStatus =
      res.status === 'done'
        ? 'completed'
        : res.status === 'failed' || res.status === 'rejected'
          ? 'failed'
          : res.status === 'running'
            ? 'processing'
            : 'queued';

    if (status === 'failed') {
      throw new ProviderExecutionError(
        this.slug,
        'CREATIFY_JOB_FAILED',
        res.failed_reason || `Creatify job ended with status "${res.status}".`,
        { retryable: false, shouldTripCircuit: true },
      );
    }

    return {
      status,
      externalJobId: res.id || externalJobId,
      videoUrl: res.video_output,
      thumbnailUrl: res.video_thumbnail,
      rawMetadata: { ...res },
    };
  }

  private assertCredentials(ctx: ProviderExecutionContext): { apiId: string; apiKey: string } {
    const apiKey = assertApiKey(ctx);
    const apiId = ctx.apiSecretId?.trim();
    if (!apiId) {
      throw new ProviderExecutionError(
        this.slug,
        'CREATIFY_API_ID_MISSING',
        'Creatify X-API-ID credential is not configured.',
        { retryable: false, shouldTripCircuit: false, statusCode: 401 },
      );
    }
    return { apiId, apiKey };
  }

  private mapAspectRatio(ratio: string): string {
    if (ratio === '16:9') return '16x9';
    if (ratio === '1:1') return '1x1';
    if (ratio === '4:5') return '4x5';
    return '9x16';
  }
}

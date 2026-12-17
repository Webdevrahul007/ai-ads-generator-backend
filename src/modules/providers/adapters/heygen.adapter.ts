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

interface HeyGenGenerateResponse {
  error?: { message?: string } | null;
  data?: {
    video_id?: string;
  };
}

interface HeyGenStatusResponse {
  code?: number;
  message?: string;
  data?: {
    id?: string;
    status?: 'waiting' | 'pending' | 'processing' | 'completed' | 'failed';
    video_url?: string;
    thumbnail_url?: string;
    error?: { message?: string } | string | null;
  };
}

const DEFAULT_BASE_URL = 'https://api.heygen.com/v2';

@Injectable()
export class HeyGenAdapter implements BaseProviderAdapter {
  readonly slug = 'heygen';
  readonly capability = 'ugc' as const;

  async createUgcVideo(
    ctx: ProviderExecutionContext,
    input: UgcGenerationInput,
  ): Promise<UgcExecutionOutput> {
    const apiKey = assertApiKey(ctx);
    const baseUrl = normalizeBaseUrl(ctx.provider.baseUrl, DEFAULT_BASE_URL);
    const defaults = (ctx.settings['render_defaults'] ?? {}) as {
      testMode?: boolean;
      captionDefault?: boolean;
    };

    const dimension = this.mapAspectRatioToDimension(input.aspectRatio);
    const voicePayload = input.audioUrl
      ? { type: 'audio', audio_url: input.audioUrl }
      : {
          type: 'text',
          input_text: input.scriptText,
          voice_id: input.voiceStyle || '1bd001e7e50f421d891986aad5158bc8',
        };

    const body = {
      video_inputs: [
        {
          character: {
            type: 'avatar',
            avatar_id: input.actorId,
            avatar_style: 'normal',
          },
          voice: voicePayload,
        },
      ],
      dimension,
      caption: defaults.captionDefault ?? true,
      test: defaults.testMode ?? false,
      ...(input.webhookUrl ? { callback_url: input.webhookUrl } : {}),
    };

    const res = await providerFetchJson<HeyGenGenerateResponse>(ctx, `${baseUrl}/video/generate`, {
      method: 'POST',
      headers: { 'X-Api-Key': apiKey },
      body,
    });

    const videoId = res.data?.video_id;
    if (!videoId) {
      throw new ProviderExecutionError(
        this.slug,
        'HEYGEN_INVALID_SUBMIT',
        res.error?.message || 'HeyGen did not return a video_id.',
        { retryable: true, shouldTripCircuit: true },
      );
    }

    return {
      status: 'queued',
      externalJobId: videoId,
      rawMetadata: { ...res },
    };
  }

  async pollUgcStatus(
    ctx: ProviderExecutionContext,
    externalJobId: string,
  ): Promise<UgcExecutionOutput> {
    const apiKey = assertApiKey(ctx);
    const baseUrl = normalizeBaseUrl(ctx.provider.baseUrl, DEFAULT_BASE_URL);
    // HeyGen video status endpoint lives on /v1/video_status.get on the same host
    const origin = new URL(baseUrl).origin;
    const statusEndpoint = `${origin}/v1/video_status.get?video_id=${encodeURIComponent(externalJobId)}`;

    const res = await providerFetchJson<HeyGenStatusResponse>(ctx, statusEndpoint, {
      method: 'GET',
      headers: { 'X-Api-Key': apiKey },
    });

    const remote = res.data;
    const status: VariantStatus =
      remote?.status === 'completed'
        ? 'completed'
        : remote?.status === 'failed'
          ? 'failed'
          : remote?.status === 'processing'
            ? 'processing'
            : 'queued';

    if (status === 'failed') {
      const errorMsg =
        typeof remote?.error === 'string'
          ? remote.error
          : remote?.error?.message || 'HeyGen UGC video generation failed.';
      throw new ProviderExecutionError(this.slug, 'HEYGEN_JOB_FAILED', errorMsg, {
        retryable: false,
        shouldTripCircuit: true,
      });
    }

    return {
      status,
      externalJobId,
      videoUrl: remote?.video_url,
      thumbnailUrl: remote?.thumbnail_url,
      rawMetadata: { ...res },
    };
  }

  private mapAspectRatioToDimension(ratio: string): { width: number; height: number } {
    switch (ratio) {
      case '16:9':
        return { width: 1280, height: 720 };
      case '1:1':
        return { width: 1080, height: 1080 };
      case '4:5':
        return { width: 864, height: 1080 };
      case '9:16':
      default:
        return { width: 720, height: 1280 };
    }
  }
}

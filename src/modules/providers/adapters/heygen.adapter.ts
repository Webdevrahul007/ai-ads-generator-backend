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

interface HeyGenVideoTranslateResponse {
  error?: { message?: string } | null;
  data?: {
    video_translate_id?: string;
  };
}

interface HeyGenVideoTranslateStatusResponse {
  error?: { message?: string } | null;
  data?: {
    video_translate_id?: string;
    title?: string;
    status?: 'pending' | 'running' | 'success' | 'failed';
    url?: string;
    message?: string;
  };
}

export interface HeyGenLipSyncTranslateInput {
  videoUrl: string;
  outputLanguage: string;
  title?: string;
  speakerNum?: number;
  webhookUrl?: string;
}

export interface HeyGenLipSyncTranslateOutput {
  externalJobId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  dubbedVideoUrl?: string;
  errorMessage?: string;
  rawMetadata?: Record<string, unknown>;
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

  async translateVideoWithLipSync(
    ctx: ProviderExecutionContext,
    input: HeyGenLipSyncTranslateInput,
  ): Promise<HeyGenLipSyncTranslateOutput> {
    const apiKey = assertApiKey(ctx);
    const baseUrl = normalizeBaseUrl(ctx.provider.baseUrl, DEFAULT_BASE_URL);

    const body: Record<string, unknown> = {
      video_url: input.videoUrl,
      output_language: input.outputLanguage,
      translate_audio_only: false,
      enable_dynamic_duration: true,
    };
    if (input.title?.trim()) {
      body.title = input.title.trim().slice(0, 160);
    }
    if (typeof input.speakerNum === 'number' && input.speakerNum > 0) {
      body.speaker_num = Math.min(10, Math.round(input.speakerNum));
    }
    if (input.webhookUrl?.trim()) {
      body.callback_url = input.webhookUrl.trim();
    }

    const res = await providerFetchJson<HeyGenVideoTranslateResponse>(
      ctx,
      `${baseUrl}/video_translate`,
      {
        method: 'POST',
        headers: { 'X-Api-Key': apiKey },
        body,
      },
    );

    const translateId = res.data?.video_translate_id;
    if (!translateId) {
      throw new ProviderExecutionError(
        this.slug,
        'HEYGEN_TRANSLATE_INVALID_SUBMIT',
        res.error?.message || 'HeyGen did not return a video_translate_id.',
        { retryable: true, shouldTripCircuit: true },
      );
    }

    return {
      externalJobId: translateId,
      status: 'processing',
      rawMetadata: { ...res },
    };
  }

  async pollVideoTranslateStatus(
    ctx: ProviderExecutionContext,
    videoTranslateId: string,
  ): Promise<HeyGenLipSyncTranslateOutput> {
    const apiKey = assertApiKey(ctx);
    const baseUrl = normalizeBaseUrl(ctx.provider.baseUrl, DEFAULT_BASE_URL);

    const res = await providerFetchJson<HeyGenVideoTranslateStatusResponse>(
      ctx,
      `${baseUrl}/video_translate/${encodeURIComponent(videoTranslateId)}`,
      {
        method: 'GET',
        headers: { 'X-Api-Key': apiKey },
      },
    );

    const remote = res.data;
    const rawStatus = remote?.status;
    const status: HeyGenLipSyncTranslateOutput['status'] =
      rawStatus === 'success'
        ? 'completed'
        : rawStatus === 'failed'
          ? 'failed'
          : rawStatus === 'pending'
            ? 'queued'
            : 'processing';

    return {
      externalJobId: videoTranslateId,
      status,
      dubbedVideoUrl: remote?.url || undefined,
      errorMessage:
        status === 'failed'
          ? remote?.message || res.error?.message || 'HeyGen lip-sync translation failed.'
          : undefined,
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

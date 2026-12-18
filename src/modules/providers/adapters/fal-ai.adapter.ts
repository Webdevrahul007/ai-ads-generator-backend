import { Injectable } from '@nestjs/common';
import { assertSameProviderDomainUrl } from '../../../common/security/ssrf.util';
import type { VariantStatus } from '../../../database/entities/media-generation.entities';
import type {
  BaseProviderAdapter,
  ProviderExecutionContext,
  VideoGenerationInput,
  VideoGenerationOutput,
} from '../interfaces/provider-adapter.interface';
import { ProviderExecutionError } from '../provider-error.util';
import { assertApiKey, normalizeBaseUrl, providerFetchJson } from './adapter-http.util';

interface FalSubmitResponse {
  request_id: string;
  status_url?: string;
  response_url?: string;
}

interface FalStatusResponse {
  status: 'IN_QUEUE' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  response_url?: string;
  error?: string;
}

interface FalVideoPayload {
  video?: { url?: string };
  thumbnail?: { url?: string };
  url?: string;
}

const DEFAULT_BASE_URL = 'https://queue.fal.run';

@Injectable()
export class FalAiAdapter implements BaseProviderAdapter {
  readonly slug = 'fal_ai';
  readonly capability = 'video' as const;

  async generateVideo(
    ctx: ProviderExecutionContext,
    input: VideoGenerationInput,
  ): Promise<VideoGenerationOutput> {
    const apiKey = assertApiKey(ctx);
    const baseUrl = normalizeBaseUrl(ctx.provider.baseUrl, DEFAULT_BASE_URL);
    const modelSettings = (ctx.settings['default_model'] ?? {}) as { model?: string };
    const model =
      input.modelOverride || modelSettings.model || 'fal-ai/kling-video/v2/master/text-to-video';

    const cleanModelPath = model.replace(/^\/+/, '');
    const url = input.webhookUrl
      ? `${baseUrl}/${cleanModelPath}?fal_webhook=${encodeURIComponent(input.webhookUrl)}`
      : `${baseUrl}/${cleanModelPath}`;

    const submitted = await providerFetchJson<FalSubmitResponse>(ctx, url, {
      method: 'POST',
      headers: {
        Authorization: `Key ${apiKey}`,
      },
      body: {
        prompt: input.prompt,
        duration: String(input.durationSec || 6),
        aspect_ratio: input.aspectRatio || '9:16',
        resolution: input.resolution || '1080p',
        generate_audio: input.withAudio,
        ...(input.imageUrl ? { image_url: input.imageUrl } : {}),
      },
    });

    if (!submitted.request_id) {
      throw new ProviderExecutionError(
        this.slug,
        'FAL_INVALID_SUBMIT_RESPONSE',
        'Fal.ai did not return a request_id.',
        { retryable: true, shouldTripCircuit: true },
      );
    }

    return {
      status: 'queued',
      externalTaskId: submitted.request_id,
      statusUrl: submitted.status_url,
      responseUrl: submitted.response_url,
      modelUsed: model,
      rawMetadata: { ...submitted },
    };
  }

  async pollVideoStatus(
    ctx: ProviderExecutionContext,
    externalTaskId: string,
    statusUrl?: string,
  ): Promise<VideoGenerationOutput> {
    const apiKey = assertApiKey(ctx);
    const baseUrl = normalizeBaseUrl(ctx.provider.baseUrl, DEFAULT_BASE_URL);
    const modelSettings = (ctx.settings['default_model'] ?? {}) as { model?: string };
    const model = modelSettings.model || 'fal-ai/kling-video/v2/master/text-to-video';

    const isE2eSandbox =
      process.env.NODE_ENV === 'test' && ctx.settings['__e2e_local_sandbox'] === true;

    const resolvedStatusUrl =
      statusUrl ||
      `${baseUrl}/${model.replace(/^\/+/, '')}/requests/${encodeURIComponent(externalTaskId)}/status`;
    if (statusUrl && !isE2eSandbox) {
      await assertSameProviderDomainUrl(statusUrl, baseUrl);
    }

    const statusRes = await providerFetchJson<FalStatusResponse>(ctx, resolvedStatusUrl, {
      method: 'GET',
      headers: { Authorization: `Key ${apiKey}` },
    });

    const mappedStatus: VariantStatus =
      statusRes.status === 'COMPLETED'
        ? 'completed'
        : statusRes.status === 'FAILED'
          ? 'failed'
          : statusRes.status === 'IN_PROGRESS'
            ? 'processing'
            : 'queued';

    if (mappedStatus === 'failed') {
      throw new ProviderExecutionError(
        this.slug,
        'FAL_GENERATION_FAILED',
        statusRes.error || 'Fal.ai video generation failed.',
        { retryable: false, shouldTripCircuit: true },
      );
    }

    if (mappedStatus !== 'completed') {
      return {
        status: mappedStatus,
        externalTaskId,
        statusUrl: resolvedStatusUrl,
        responseUrl: statusRes.response_url,
        modelUsed: model,
      };
    }

    const responseUrl =
      statusRes.response_url ||
      `${baseUrl}/${model.replace(/^\/+/, '')}/requests/${encodeURIComponent(externalTaskId)}`;
    if (statusRes.response_url && !isE2eSandbox) {
      await assertSameProviderDomainUrl(statusRes.response_url, baseUrl);
    }

    const resultPayload = await providerFetchJson<FalVideoPayload>(ctx, responseUrl, {
      method: 'GET',
      headers: { Authorization: `Key ${apiKey}` },
    });

    return {
      status: 'completed',
      externalTaskId,
      statusUrl: resolvedStatusUrl,
      responseUrl,
      videoUrl: resultPayload.video?.url ?? resultPayload.url,
      thumbnailUrl: resultPayload.thumbnail?.url,
      modelUsed: model,
      rawMetadata: { ...resultPayload },
    };
  }
}

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ProvidersEnvConfig } from '../../../config/configuration';
import type { VariantStatus } from '../../../database/entities/media-generation.entities';
import type {
  BaseProviderAdapter,
  ProviderExecutionContext,
  RenderExecutionOutput,
  RenderTimelineInput,
} from '../interfaces/provider-adapter.interface';
import { ProviderExecutionError } from '../provider-error.util';
import { assertApiKey, normalizeBaseUrl, providerFetchJson } from './adapter-http.util';

interface ShotstackSubmitResponse {
  success?: boolean;
  message?: string;
  response?: {
    id: string;
    message?: string;
  };
}

interface ShotstackStatusResponse {
  success?: boolean;
  response?: {
    id: string;
    status: 'queued' | 'fetching' | 'rendering' | 'saving' | 'done' | 'failed';
    url?: string;
    poster?: string;
    thumbnail?: string;
    renderTime?: number;
    error?: string;
  };
}

const DEFAULT_BASE_URL = 'https://api.shotstack.io/v1';

@Injectable()
export class ShotstackAdapter implements BaseProviderAdapter {
  readonly slug = 'shotstack';
  readonly capability = 'render' as const;
  private readonly defaultStage: 'stage' | 'v1';

  constructor(configService: ConfigService) {
    const providersEnv = configService.getOrThrow<ProvidersEnvConfig>('providers');
    this.defaultStage = providersEnv.shotstackEnv;
  }

  async submitRender(
    ctx: ProviderExecutionContext,
    input: RenderTimelineInput,
  ): Promise<RenderExecutionOutput> {
    const apiKey = assertApiKey(ctx);
    const endpoint = `${this.resolveStageBaseUrl(ctx)}/render`;
    const renderDefaults = (ctx.settings['render_defaults'] ?? {}) as {
      format?: string;
      fps?: number;
      defaultResolution?: string;
    };

    const resolution = this.normalizeResolution(
      input.resolution || renderDefaults.defaultResolution || '1080',
    );

    const payload = {
      timeline: input.timelineJson,
      output: {
        format: renderDefaults.format || 'mp4',
        resolution,
        aspectRatio: input.aspectRatio || '9:16',
        fps: renderDefaults.fps ?? 30,
      },
      ...(input.webhookUrl ? { callback: input.webhookUrl } : {}),
    };

    const res = await providerFetchJson<ShotstackSubmitResponse>(ctx, endpoint, {
      method: 'POST',
      headers: { 'x-api-key': apiKey },
      body: payload,
    });

    const renderId = res.response?.id;
    if (!renderId) {
      throw new ProviderExecutionError(
        this.slug,
        'SHOTSTACK_INVALID_SUBMIT',
        res.message || 'Shotstack did not return a render ID.',
        { retryable: true, shouldTripCircuit: true },
      );
    }

    return {
      status: 'queued',
      externalRenderId: renderId,
      rawMetadata: { ...res },
    };
  }

  async pollRenderStatus(
    ctx: ProviderExecutionContext,
    externalRenderId: string,
  ): Promise<RenderExecutionOutput> {
    const apiKey = assertApiKey(ctx);
    const endpoint = `${this.resolveStageBaseUrl(ctx)}/render/${encodeURIComponent(externalRenderId)}`;

    const res = await providerFetchJson<ShotstackStatusResponse>(ctx, endpoint, {
      method: 'GET',
      headers: { 'x-api-key': apiKey },
    });

    const remote = res.response;
    if (!remote) {
      throw new ProviderExecutionError(
        this.slug,
        'SHOTSTACK_INVALID_STATUS',
        'Shotstack status payload missing response object.',
        { retryable: true, shouldTripCircuit: true },
      );
    }

    const status: VariantStatus =
      remote.status === 'done'
        ? 'completed'
        : remote.status === 'failed'
          ? 'failed'
          : remote.status === 'queued'
            ? 'queued'
            : 'processing';

    if (status === 'failed') {
      throw new ProviderExecutionError(
        this.slug,
        'SHOTSTACK_RENDER_FAILED',
        remote.error || 'Shotstack render failed.',
        { retryable: false, shouldTripCircuit: true },
      );
    }

    return {
      status,
      externalRenderId: remote.id || externalRenderId,
      outputUrl: remote.url,
      thumbnailUrl: remote.thumbnail || remote.poster,
      renderDurationMs:
        typeof remote.renderTime === 'number' ? Math.round(remote.renderTime * 1000) : undefined,
      rawMetadata: { ...remote },
    };
  }

  private resolveStageBaseUrl(ctx: ProviderExecutionContext): string {
    const raw = normalizeBaseUrl(ctx.provider.baseUrl, DEFAULT_BASE_URL);
    const renderDefaults = (ctx.settings['render_defaults'] ?? {}) as { stage?: string };
    const stage = renderDefaults.stage || this.defaultStage;
    if (stage === 'stage' && raw.endsWith('/v1')) {
      return raw.replace(/\/v1$/, '/stage');
    }
    if (stage === 'v1' && raw.endsWith('/stage')) {
      return raw.replace(/\/stage$/, '/v1');
    }
    return raw;
  }

  private normalizeResolution(resolution: string): string {
    const cleaned = resolution.toLowerCase().replace(/p$/, '');
    if (['preview', 'mobile', 'sd', 'hd', '1080', '4k'].includes(cleaned)) {
      return cleaned === '720' ? 'hd' : cleaned;
    }
    if (cleaned === '720') return 'hd';
    if (cleaned === '360') return 'mobile';
    return '1080';
  }
}

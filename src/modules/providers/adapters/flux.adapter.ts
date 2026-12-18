import { Injectable } from '@nestjs/common';
import { assertSameProviderDomainUrl } from '../../../common/security/ssrf.util';
import type {
  BaseProviderAdapter,
  GeneratedImageArtifact,
  ImageGenerationInput,
  ImageGenerationOutput,
  ProviderExecutionContext,
} from '../interfaces/provider-adapter.interface';
import { ProviderExecutionError } from '../provider-error.util';
import { assertApiKey, normalizeBaseUrl, providerFetchJson, sleep } from './adapter-http.util';

interface FluxSubmitResponse {
  id: string;
  polling_url?: string;
}

interface FluxPollResponse {
  id: string;
  status: string;
  result?: {
    sample?: string;
    seed?: number;
  };
}

const DEFAULT_BASE_URL = 'https://api.bfl.ml/v1';

@Injectable()
export class FluxAdapter implements BaseProviderAdapter {
  readonly slug = 'flux';
  readonly capability = 'image' as const;

  async generateImage(
    ctx: ProviderExecutionContext,
    input: ImageGenerationInput,
  ): Promise<ImageGenerationOutput> {
    const apiKey = assertApiKey(ctx);
    const baseUrl = normalizeBaseUrl(ctx.provider.baseUrl, DEFAULT_BASE_URL);
    const modelSettings = (ctx.settings['default_model'] ?? {}) as {
      model?: string;
      steps?: number;
      guidance?: number;
    };
    const model = input.modelOverride || modelSettings.model || 'flux-pro-1.1';
    const endpoint = `${baseUrl}/${encodeURIComponent(model)}`;

    const desiredCount = Math.min(4, Math.max(1, input.count || 1));
    const images: GeneratedImageArtifact[] = [];
    let lastTaskId: string | undefined;

    for (let i = 0; i < desiredCount; i += 1) {
      const submitRes = await providerFetchJson<FluxSubmitResponse>(ctx, endpoint, {
        method: 'POST',
        headers: { 'x-key': apiKey },
        body: {
          prompt: input.prompt,
          width: input.width || 1024,
          height: input.height || 1024,
          ...(input.seed !== undefined ? { seed: input.seed + i } : {}),
          ...(input.referenceImageUrl ? { image_prompt: input.referenceImageUrl } : {}),
          steps: modelSettings.steps ?? 28,
          guidance: modelSettings.guidance ?? 3.5,
          output_format: 'png',
          safety_tolerance: 2,
        },
      });

      lastTaskId = submitRes.id;
      let pollUrl = `${baseUrl}/get_result?id=${encodeURIComponent(submitRes.id)}`;
      if (submitRes.polling_url) {
        const isE2eSandbox =
          process.env.NODE_ENV === 'test' && ctx.settings['__e2e_local_sandbox'] === true;
        if (!isE2eSandbox) {
          await assertSameProviderDomainUrl(submitRes.polling_url, baseUrl);
        }
        pollUrl = submitRes.polling_url;
      }

      const result = await this.pollUntilReady(ctx, apiKey, pollUrl);
      if (result.result?.sample) {
        images.push({
          url: result.result.sample,
          mimeType: 'image/png',
          width: input.width || 1024,
          height: input.height || 1024,
          seed: result.result.seed,
        });
      }
    }

    if (!images.length) {
      throw new ProviderExecutionError(
        this.slug,
        'FLUX_EMPTY_OUTPUT',
        'Flux generation completed without any image URL.',
        { retryable: true, shouldTripCircuit: true },
      );
    }

    return {
      images,
      modelUsed: model,
      externalTaskId: lastTaskId,
      rawMetadata: { provider: this.slug, model, count: images.length },
    };
  }

  private async pollUntilReady(
    ctx: ProviderExecutionContext,
    apiKey: string,
    pollUrl: string,
  ): Promise<FluxPollResponse> {
    const deadline = Date.now() + Math.min(ctx.timeoutMs || 60_000, 90_000);
    while (Date.now() < deadline) {
      const status = await providerFetchJson<FluxPollResponse>(ctx, pollUrl, {
        method: 'GET',
        headers: { 'x-key': apiKey },
      });

      const normalized = status.status?.toLowerCase();
      if (normalized === 'ready') {
        return status;
      }
      if (normalized === 'error' || normalized === 'failed' || normalized === 'content moderated') {
        throw new ProviderExecutionError(
          this.slug,
          'FLUX_GENERATION_FAILED',
          `Flux generation failed with status "${status.status}".`,
          { retryable: normalized !== 'content moderated', shouldTripCircuit: normalized === 'error' },
        );
      }

      await sleep(1500);
    }

    throw new ProviderExecutionError(
      this.slug,
      'FLUX_POLL_TIMEOUT',
      'Flux generation polling timed out.',
      { retryable: true, shouldTripCircuit: true },
    );
  }
}

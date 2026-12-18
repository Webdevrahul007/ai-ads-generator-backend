import { Injectable } from '@nestjs/common';
import { safeFetch } from '../../../common/security/ssrf.util';
import type {
  BaseProviderAdapter,
  GeneratedImageArtifact,
  ImageGenerationInput,
  ImageGenerationOutput,
  ProviderExecutionContext,
} from '../interfaces/provider-adapter.interface';
import { ProviderExecutionError } from '../provider-error.util';
import { assertApiKey, normalizeBaseUrl, providerFetchJson } from './adapter-http.util';

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
        inlineData?: { mimeType?: string; data?: string };
        inline_data?: { mime_type?: string; data?: string };
      }>;
    };
  }>;
}

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

@Injectable()
export class NanoBananaAdapter implements BaseProviderAdapter {
  readonly slug = 'nano_banana';
  readonly capability = 'image' as const;

  async generateImage(
    ctx: ProviderExecutionContext,
    input: ImageGenerationInput,
  ): Promise<ImageGenerationOutput> {
    const apiKey = assertApiKey(ctx);
    const baseUrl = normalizeBaseUrl(ctx.provider.baseUrl, DEFAULT_BASE_URL);
    const modelSettings = (ctx.settings['default_model'] ?? {}) as { model?: string };
    const model = input.modelOverride || modelSettings.model || 'gemini-2.5-flash-image';

    const parts: Array<Record<string, unknown>> = [
      {
        text: this.buildEnrichedPrompt(input),
      },
    ];

    if (input.referenceImageUrl && (input.mode === 'remix' || input.mode === 'product_shot')) {
      const refImage = await this.fetchReferenceAsInlineData(input.referenceImageUrl);
      if (refImage) {
        parts.push({ inlineData: refImage });
      }
    }

    const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`;
    const desiredCount = Math.min(4, Math.max(1, input.count || 1));
    const images: GeneratedImageArtifact[] = [];

    for (let i = 0; i < desiredCount; i += 1) {
      const payload = await providerFetchJson<GeminiGenerateContentResponse>(ctx, endpoint, {
        method: 'POST',
        headers: {
          'x-goog-api-key': apiKey,
        },
        body: {
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseModalities: ['IMAGE'],
            imageConfig: {
              aspectRatio: input.aspectRatio || '1:1',
            },
          },
        },
      });

      const candidateParts = payload.candidates?.[0]?.content?.parts ?? [];
      for (const part of candidateParts) {
        const data = part.inlineData?.data ?? part.inline_data?.data;
        if (data) {
          const mimeType =
            part.inlineData?.mimeType ?? part.inline_data?.mime_type ?? 'image/png';
          images.push({
            base64: data,
            mimeType,
            width: input.width,
            height: input.height,
          });
        }
      }
    }

    if (!images.length) {
      throw new ProviderExecutionError(
        this.slug,
        'NANO_BANANA_EMPTY_OUTPUT',
        'Nano Banana returned no generated image payloads.',
        { retryable: true, shouldTripCircuit: true },
      );
    }

    return {
      images: images.slice(0, desiredCount),
      modelUsed: model,
      rawMetadata: { provider: this.slug, model, count: images.length },
    };
  }

  private buildEnrichedPrompt(input: ImageGenerationInput): string {
    const pieces = [input.prompt.trim()];
    if (input.brandContext?.name) {
      pieces.push(`Brand: ${input.brandContext.name}`);
    }
    if (input.brandContext?.primaryColor) {
      pieces.push(`Primary palette accent: ${input.brandContext.primaryColor}`);
    }
    if (input.negativePrompt) {
      pieces.push(`Avoid: ${input.negativePrompt.trim()}`);
    }
    return pieces.join('. ');
  }

  private async fetchReferenceAsInlineData(
    url: string,
  ): Promise<{ mimeType: string; data: string } | null> {
    try {
      const res = await safeFetch(url, { httpsOnly: true, timeoutMs: 8000 });
      if (!res.ok) return null;
      const mimeType = res.headers.get('content-type')?.split(';')[0]?.trim() || 'image/jpeg';
      const arrayBuf = await res.arrayBuffer();
      if (arrayBuf.byteLength > 8 * 1024 * 1024) return null;
      return {
        mimeType,
        data: Buffer.from(arrayBuf).toString('base64'),
      };
    } catch {
      return null;
    }
  }
}

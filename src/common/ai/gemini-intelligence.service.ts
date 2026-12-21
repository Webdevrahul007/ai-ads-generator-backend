import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import type { ProvidersEnvConfig } from '../../config/configuration';

export interface MultimodalSceneBeat {
  startSec: number;
  endSec: number;
  visual: string;
  audioOrText: string;
  beatType: 'hook' | 'problem' | 'solution' | 'proof' | 'demo' | 'offer' | 'cta' | 'other';
}

export interface MultimodalCompetitorAnalysis {
  hookText: string;
  fullScript: string;
  pitchAngle: string;
  tone: string;
  visualStyle: string;
  pacing: string;
  ctaLabel: string;
  sceneBreakdown: MultimodalSceneBeat[];
  strengths: string[];
  recommendations: string[];
  modelUsed: string;
}

export interface LocalizationTargetSpec {
  locale: string;
  language: string;
  currency?: string;
}

export interface LocalizedCopyVariant {
  targetLocale: string;
  targetLanguage: string;
  targetCurrency: string | null;
  localizedScript: string;
  localizedHook: string | null;
  localizedCta: string | null;
  localizedPriceDisplay: string | null;
}

const DEFAULT_MODEL = 'gemini-helium';

@Injectable()
export class GeminiIntelligenceService {
  private readonly geminiApiKey: string;
  private client: GoogleGenAI | null = null;

  constructor(configService: ConfigService) {
    const providers = configService.get<ProvidersEnvConfig>('providers');
    this.geminiApiKey = (providers?.geminiApiKey || process.env.GEMINI_API_KEY || '').trim();
  }

  private getClient(): GoogleGenAI {
    if (!this.geminiApiKey) {
      throw new ServiceUnavailableException(
        'GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY to enable multimodal analysis and localization.',
      );
    }
    if (!this.client) {
      this.client = new GoogleGenAI({
        apiKey: this.geminiApiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    }
    return this.client;
  }

  async analyzeCompetitorMedia(input: {
    mediaType: 'image' | 'video';
    mimeType: string;
    base64Data: string;
    platform: string;
    formatLabel: string;
    title: string;
    existingHook?: string;
  }): Promise<MultimodalCompetitorAnalysis> {
    const ai = this.getClient();

    const prompt = [
      `Analyze this competitor ${input.mediaType} ad from ${input.platform} (${input.formatLabel}).`,
      `Ad title: "${input.title}".`,
      input.existingHook ? `Known hook hint: "${input.existingHook}".` : '',
      'Extract the exact creative structure so another brand can recreate the same pitch style, pacing, and visual framing for their own product without copying trademarks.',
      'For static images, provide 1-3 logical visual beats using startSec: 0 and endSec: 5.',
      'Return valid JSON matching the provided schema.',
    ]
      .filter(Boolean)
      .join(' ');

    const interaction = await ai.interactions.create({
      model: DEFAULT_MODEL,
      system_instruction:
        'You are a senior direct-response creative strategist analyzing paid social ads. Extract concise, actionable pitch, script, pacing, tone, and visual direction JSON.',
      input: [
        {
          type: input.mediaType,
          mime_type: input.mimeType,
          data: input.base64Data,
        } as unknown as { type: 'image'; mime_type: string; data: string },
        {
          type: 'text',
          text: prompt,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            hookText: { type: 'string' },
            fullScript: { type: 'string' },
            pitchAngle: { type: 'string' },
            tone: { type: 'string' },
            visualStyle: { type: 'string' },
            pacing: { type: 'string' },
            ctaLabel: { type: 'string' },
            sceneBreakdown: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  startSec: { type: 'number' },
                  endSec: { type: 'number' },
                  visual: { type: 'string' },
                  audioOrText: { type: 'string' },
                  beatType: {
                    type: 'string',
                    enum: ['hook', 'problem', 'solution', 'proof', 'demo', 'offer', 'cta', 'other'],
                  },
                },
                required: ['startSec', 'endSec', 'visual', 'audioOrText', 'beatType'],
              },
            },
            strengths: { type: 'array', items: { type: 'string' } },
            recommendations: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'hookText',
            'fullScript',
            'pitchAngle',
            'tone',
            'visualStyle',
            'pacing',
            'ctaLabel',
            'sceneBreakdown',
            'strengths',
            'recommendations',
          ],
        },
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new ServiceUnavailableException(
        'Multimodal analyzer returned an empty response. Please retry.',
      );
    }

    let parsed: Omit<MultimodalCompetitorAnalysis, 'modelUsed'>;
    try {
      parsed = JSON.parse(rawText) as Omit<MultimodalCompetitorAnalysis, 'modelUsed'>;
    } catch {
      throw new ServiceUnavailableException(
        'Multimodal analyzer returned invalid JSON output. Please retry.',
      );
    }

    return {
      hookText: String(parsed.hookText ?? '').slice(0, 2000),
      fullScript: String(parsed.fullScript ?? '').slice(0, 4000),
      pitchAngle: String(parsed.pitchAngle ?? '').slice(0, 120),
      tone: String(parsed.tone ?? '').slice(0, 80),
      visualStyle: String(parsed.visualStyle ?? '').slice(0, 255),
      pacing: String(parsed.pacing ?? '').slice(0, 80),
      ctaLabel: String(parsed.ctaLabel ?? 'Shop Now').slice(0, 64),
      sceneBreakdown: Array.isArray(parsed.sceneBreakdown) ? parsed.sceneBreakdown.slice(0, 20) : [],
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 8).map(String) : [],
      recommendations: Array.isArray(parsed.recommendations)
        ? parsed.recommendations.slice(0, 8).map(String)
        : [],
      modelUsed: DEFAULT_MODEL,
    };
  }

  async localizeAdCopyBatch(input: {
    sourceLanguage: string;
    sourceScript: string;
    sourceHook?: string | null;
    sourceCta?: string | null;
    sourcePriceDisplay?: string | null;
    productName?: string | null;
    brandName?: string | null;
    targets: LocalizationTargetSpec[];
  }): Promise<{ translations: LocalizedCopyVariant[]; modelUsed: string }> {
    const ai = this.getClient();

    const targetLines = input.targets
      .map(
        (t) =>
          `- locale: "${t.locale}", language: "${t.language}"${t.currency ? `, currency: "${t.currency}"` : ''}`,
      )
      .join('\n');

    const prompt = [
      `Transcreate and culturally localize this paid social ad copy from "${input.sourceLanguage}" into each target market below.`,
      'Keep spoken rhythm, hook punchiness, and natural ad-creator phrasing (do not produce stiff literal translations).',
      input.brandName ? `Brand name (keep recognizable): ${input.brandName}` : '',
      input.productName ? `Product name: ${input.productName}` : '',
      `Source script: ${input.sourceScript}`,
      input.sourceHook ? `Source hook: ${input.sourceHook}` : '',
      input.sourceCta ? `Source CTA: ${input.sourceCta}` : '',
      input.sourcePriceDisplay
        ? `Source price display: ${input.sourcePriceDisplay} (localize formatting for each target currency if specified; preserve numeric value sensibly if FX not provided).`
        : '',
      'Target markets:',
      targetLines,
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: DEFAULT_MODEL,
      system_instruction:
        'You are a native-level global performance marketing localization specialist. Output natural, lip-sync-friendly spoken ad scripts in JSON matching the requested schema.',
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            translations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  targetLocale: { type: 'string' },
                  targetLanguage: { type: 'string' },
                  targetCurrency: { type: 'string' },
                  localizedScript: { type: 'string' },
                  localizedHook: { type: 'string' },
                  localizedCta: { type: 'string' },
                  localizedPriceDisplay: { type: 'string' },
                },
                required: ['targetLocale', 'targetLanguage', 'localizedScript'],
              },
            },
          },
          required: ['translations'],
        },
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new ServiceUnavailableException(
        'Localization model returned an empty response. Please retry.',
      );
    }

    let parsed: { translations?: Array<Partial<LocalizedCopyVariant>> };
    try {
      parsed = JSON.parse(rawText) as { translations?: Array<Partial<LocalizedCopyVariant>> };
    } catch {
      throw new ServiceUnavailableException(
        'Localization model returned invalid JSON output. Please retry.',
      );
    }

    const list = Array.isArray(parsed.translations) ? parsed.translations : [];
    const translations: LocalizedCopyVariant[] = list.map((item, idx) => {
      const fallbackTarget = input.targets[idx];
      return {
        targetLocale: String(item.targetLocale || fallbackTarget?.locale || 'en-US').slice(0, 32),
        targetLanguage: String(item.targetLanguage || fallbackTarget?.language || 'English').slice(
          0,
          64,
        ),
        targetCurrency: item.targetCurrency
          ? String(item.targetCurrency).slice(0, 8)
          : (fallbackTarget?.currency ?? null),
        localizedScript: String(item.localizedScript || '').trim().slice(0, 4000),
        localizedHook: item.localizedHook ? String(item.localizedHook).trim().slice(0, 280) : null,
        localizedCta: item.localizedCta ? String(item.localizedCta).trim().slice(0, 80) : null,
        localizedPriceDisplay: item.localizedPriceDisplay
          ? String(item.localizedPriceDisplay).trim().slice(0, 64)
          : null,
      };
    });

    return { translations, modelUsed: DEFAULT_MODEL };
  }
}

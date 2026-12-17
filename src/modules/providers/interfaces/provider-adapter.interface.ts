import type { ImageGenMode, VariantStatus } from '../../../database/entities/media-generation.entities';
import type {
  ProviderCapability,
  ProviderEntity,
} from '../../../database/entities/platform-admin.entities';

export interface ProviderExecutionContext {
  provider: ProviderEntity;
  apiKey: string;
  apiSecretId?: string;
  settings: Record<string, unknown>;
  timeoutMs: number;
  correlationId?: string;
}

export interface ImageGenerationInput {
  prompt: string;
  mode: ImageGenMode;
  aspectRatio: string;
  width: number;
  height: number;
  count: number;
  referenceImageUrl?: string | null;
  negativePrompt?: string | null;
  seed?: number;
  modelOverride?: string;
  brandContext?: {
    name?: string;
    primaryColor?: string;
    secondaryColor?: string;
    voiceTone?: string;
  };
}

export interface GeneratedImageArtifact {
  url?: string;
  base64?: string;
  mimeType: string;
  width: number;
  height: number;
  seed?: number;
}

export interface ImageGenerationOutput {
  images: GeneratedImageArtifact[];
  modelUsed: string;
  externalTaskId?: string;
  rawMetadata?: Record<string, unknown>;
}

export interface VideoGenerationInput {
  prompt: string;
  durationSec: number;
  resolution: '360p' | '720p' | '1080p' | '4k';
  aspectRatio: string;
  imageUrl?: string | null;
  withAudio: boolean;
  modelOverride?: string;
  webhookUrl?: string;
}

export interface VideoGenerationOutput {
  status: VariantStatus;
  externalTaskId: string;
  statusUrl?: string;
  responseUrl?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  modelUsed: string;
  rawMetadata?: Record<string, unknown>;
}

export interface RenderTimelineInput {
  templateId?: string | null;
  timelineJson: Record<string, unknown>;
  resolution: string;
  aspectRatio: string;
  variantIndex: number;
  webhookUrl?: string;
}

export interface RenderExecutionOutput {
  status: VariantStatus;
  externalRenderId: string;
  outputUrl?: string;
  thumbnailUrl?: string;
  renderDurationMs?: number;
  rawMetadata?: Record<string, unknown>;
}

export interface UgcGenerationInput {
  actorId: string;
  actorName: string;
  scriptText: string;
  audioUrl?: string | null;
  aspectRatio: '9:16' | '16:9' | '1:1' | '4:5';
  durationLabel: string;
  voiceStyle: string;
  captionStyle: string;
  productUrl?: string | null;
  webhookUrl?: string;
}

export interface UgcExecutionOutput {
  status: VariantStatus;
  externalJobId: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  rawMetadata?: Record<string, unknown>;
}

export interface ProviderHealthCheckResult {
  ok: boolean;
  latencyMs: number;
  message?: string;
}

export interface BaseProviderAdapter {
  readonly slug: string;
  readonly capability: ProviderCapability;

  generateImage?(
    ctx: ProviderExecutionContext,
    input: ImageGenerationInput,
  ): Promise<ImageGenerationOutput>;

  generateVideo?(
    ctx: ProviderExecutionContext,
    input: VideoGenerationInput,
  ): Promise<VideoGenerationOutput>;

  pollVideoStatus?(
    ctx: ProviderExecutionContext,
    externalTaskId: string,
    statusUrl?: string,
  ): Promise<VideoGenerationOutput>;

  submitRender?(
    ctx: ProviderExecutionContext,
    input: RenderTimelineInput,
  ): Promise<RenderExecutionOutput>;

  pollRenderStatus?(
    ctx: ProviderExecutionContext,
    externalRenderId: string,
  ): Promise<RenderExecutionOutput>;

  createUgcVideo?(
    ctx: ProviderExecutionContext,
    input: UgcGenerationInput,
  ): Promise<UgcExecutionOutput>;

  pollUgcStatus?(
    ctx: ProviderExecutionContext,
    externalJobId: string,
  ): Promise<UgcExecutionOutput>;

  healthCheck?(ctx: ProviderExecutionContext): Promise<ProviderHealthCheckResult>;
}

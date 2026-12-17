import type { ImageGenMode } from '../../database/entities/media-generation.entities';

export const QUEUE_NAMES = {
  IMAGE_GENERATION: 'adcrex-image-generation',
  VIDEO_GENERATION: 'adcrex-video-generation',
  SHOTSTACK_RENDER: 'adcrex-shotstack-render',
  UGC_GENERATION: 'adcrex-ugc-generation',
  WEBHOOKS: 'adcrex-webhooks',
  NOTIFICATIONS: 'adcrex-notifications',
  BILLING_SYNC: 'adcrex-billing-sync',
  DLQ: 'adcrex-dlq',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const ALL_QUEUE_NAMES: QueueName[] = Object.values(QUEUE_NAMES);

export interface BaseJobPayload {
  organizationId: string;
  userId?: string;
  generationJobId?: string;
  variantId?: string;
  idempotencyKey?: string;
  correlationId?: string;
}

export interface ImageJobPayload extends BaseJobPayload {
  generationJobId: string;
  preferredProviderSlug?: string;
  prompt: string;
  mode: ImageGenMode;
  aspectRatio: string;
  width: number;
  height: number;
  count: number;
  referenceImageUrl?: string | null;
  negativePrompt?: string | null;
  projectId?: string | null;
  brandKitId?: string | null;
}

export interface VideoJobPayload extends BaseJobPayload {
  generationJobId: string;
  generatedVideoId?: string;
  preferredProviderSlug?: string;
  prompt: string;
  durationSec: number;
  resolution: '360p' | '720p' | '1080p' | '4k';
  aspectRatio: string;
  imageUrl?: string | null;
  withAudio: boolean;
  projectId?: string | null;
  brandKitId?: string | null;
}

export interface ShotstackRenderJobPayload extends BaseJobPayload {
  generationJobId: string;
  renderId?: string;
  preferredProviderSlug?: string;
  templateId?: string | null;
  timelineJson: Record<string, unknown>;
  resolution: string;
  aspectRatio: string;
  variantIndex: number;
  projectId?: string | null;
}

export interface UgcJobPayload extends BaseJobPayload {
  generationJobId: string;
  ugcJobId?: string;
  preferredProviderSlug?: 'heygen' | 'creatify';
  actorId: string;
  actorName: string;
  scriptText: string;
  audioUrl?: string | null;
  aspectRatio: '9:16' | '16:9' | '1:1' | '4:5';
  durationLabel: string;
  voiceStyle: string;
  captionStyle: string;
  productUrl?: string | null;
  projectId?: string | null;
  brandKitId?: string | null;
}

export interface WebhookJobPayload extends BaseJobPayload {
  webhookEventId: string;
  source: string;
  eventType: string;
}

export interface NotificationJobPayload extends BaseJobPayload {
  channel: 'email' | 'in_app';
  template: string;
  recipientEmail?: string;
  data: Record<string, unknown>;
}

export interface BillingSyncJobPayload extends BaseJobPayload {
  usageLogId?: string;
  action: 'report_meter_usage' | 'reconcile_subscription';
  quantity?: number;
}

export interface DeadLetterJobPayload {
  originalQueue: QueueName;
  originalJobId: string;
  originalJobName: string;
  generationJobId?: string | null;
  organizationId?: string | null;
  failedReason: string;
  stacktrace?: string | null;
  attemptsMade: number;
  payload: Record<string, unknown>;
  movedAt: string;
}

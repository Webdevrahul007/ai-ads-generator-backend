import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseAuditEntity } from './base.entity';
import { GenerationJobEntity } from './media-generation.entities';

export type ProviderCapability = 'image' | 'video' | 'render' | 'ugc' | 'llm';
export type ProviderHealthStatus = 'healthy' | 'degraded' | 'down';
export type QueueRecordStatus =
  | 'waiting'
  | 'active'
  | 'completed'
  | 'failed'
  | 'delayed'
  | 'dead_letter';
export type WebhookSource = 'stripe' | 'heygen' | 'creatify' | 'shotstack' | 'fal_ai' | 'shopify';
export type WebhookStatus = 'received' | 'processing' | 'processed' | 'failed' | 'ignored';
export type AdminSettingCategory = 'billing' | 'limits' | 'providers' | 'security' | 'system';

@Entity({ name: 'providers' })
export class ProviderEntity extends BaseAuditEntity {
  @Index('ux_providers_slug', { unique: true })
  @Column({ type: 'varchar', length: 64 })
  slug: string;

  @Column({ name: 'display_name', type: 'varchar', length: 120 })
  displayName: string;

  @Index('idx_providers_capability_enabled')
  @Column({ type: 'enum', enum: ['image', 'video', 'render', 'ugc', 'llm'] })
  capability: ProviderCapability;

  @Column({ name: 'is_enabled', type: 'boolean', default: true })
  isEnabled: boolean;

  @Column({ type: 'int', default: 100 })
  priority: number;

  @Column({
    name: 'health_status',
    type: 'enum',
    enum: ['healthy', 'degraded', 'down'],
    default: 'healthy',
  })
  healthStatus: ProviderHealthStatus;

  @Column({ name: 'base_url', type: 'varchar', length: 512, nullable: true })
  baseUrl: string | null;

  @Column({ name: 'rate_limit_rpm', type: 'int', default: 60 })
  rateLimitRpm: number;

  @Column({ name: 'timeout_ms', type: 'int', default: 60000 })
  timeoutMs: number;

  @Column({ name: 'supports_fallback', type: 'boolean', default: true })
  supportsFallback: boolean;

  @Column({ name: 'fallback_provider_slug', type: 'varchar', length: 64, nullable: true })
  fallbackProviderSlug: string | null;

  @Column({ type: 'text', nullable: true })
  description: string | null;
}

@Entity({ name: 'provider_settings' })
@Unique('ux_provider_settings_key_env', ['providerId', 'settingKey', 'environment'])
export class ProviderSettingEntity extends BaseAuditEntity {
  @Index('idx_provider_settings_provider_id')
  @Column({ name: 'provider_id', type: 'char', length: 36 })
  providerId: string;

  @ManyToOne(() => ProviderEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'provider_id' })
  provider: ProviderEntity;

  @Column({ name: 'setting_key', type: 'varchar', length: 120 })
  settingKey: string;

  @Column({ name: 'setting_value_json', type: 'json', nullable: true })
  settingValueJson: unknown;

  @Column({ name: 'is_secret', type: 'boolean', default: false })
  isSecret: boolean;

  @Column({ name: 'encrypted_value', type: 'text', nullable: true })
  encryptedValue: string | null;

  @Column({ type: 'varchar', length: 32, default: 'all' })
  environment: string;
}

@Entity({ name: 'queue_job_records' })
@Unique('ux_queue_records_queue_job', ['queueName', 'bullJobId'])
export class QueueJobRecordEntity extends BaseAuditEntity {
  @Column({ name: 'queue_name', type: 'varchar', length: 80 })
  queueName: string;

  @Column({ name: 'bull_job_id', type: 'varchar', length: 120 })
  bullJobId: string;

  @Index('idx_queue_records_gen_job_id')
  @Column({ name: 'generation_job_id', type: 'char', length: 36, nullable: true })
  generationJobId: string | null;

  @ManyToOne(() => GenerationJobEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'generation_job_id' })
  generationJob: GenerationJobEntity | null;

  @Index('idx_queue_records_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36, nullable: true })
  organizationId: string | null;

  @Column({ name: 'job_name', type: 'varchar', length: 120 })
  jobName: string;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128, nullable: true })
  idempotencyKey: string | null;

  @Index('idx_queue_records_status')
  @Column({
    type: 'enum',
    enum: ['waiting', 'active', 'completed', 'failed', 'delayed', 'dead_letter'],
    default: 'waiting',
  })
  status: QueueRecordStatus;

  @Column({ name: 'attempts_made', type: 'int', default: 0 })
  attemptsMade: number;

  @Column({ name: 'max_attempts', type: 'int', default: 3 })
  maxAttempts: number;

  @Column({ name: 'payload_json', type: 'json', nullable: true })
  payloadJson: Record<string, unknown> | null;

  @Column({ name: 'result_json', type: 'json', nullable: true })
  resultJson: Record<string, unknown> | null;

  @Column({ name: 'failed_reason', type: 'text', nullable: true })
  failedReason: string | null;

  @Column({ type: 'mediumtext', nullable: true })
  stacktrace: string | null;

  @Column({ name: 'next_retry_at', type: 'datetime', precision: 3, nullable: true })
  nextRetryAt: Date | null;

  @Column({ name: 'processed_at', type: 'datetime', precision: 3, nullable: true })
  processedAt: Date | null;

  @Column({ name: 'finished_at', type: 'datetime', precision: 3, nullable: true })
  finishedAt: Date | null;
}

@Entity({ name: 'webhook_events' })
@Unique('ux_webhook_events_source_ext_id', ['source', 'externalEventId'])
export class WebhookEventEntity extends BaseAuditEntity {
  @Column({
    type: 'enum',
    enum: ['stripe', 'heygen', 'creatify', 'shotstack', 'fal_ai', 'shopify'],
  })
  source: WebhookSource;

  @Column({ name: 'external_event_id', type: 'varchar', length: 160 })
  externalEventId: string;

  @Column({ name: 'event_type', type: 'varchar', length: 120 })
  eventType: string;

  @Column({ name: 'signature_valid', type: 'boolean', default: false })
  signatureValid: boolean;

  @Index('idx_webhook_events_status')
  @Column({
    type: 'enum',
    enum: ['received', 'processing', 'processed', 'failed', 'ignored'],
    default: 'received',
  })
  status: WebhookStatus;

  @Column({ name: 'headers_json', type: 'json', nullable: true })
  headersJson: Record<string, unknown> | null;

  @Column({ name: 'payload_json', type: 'json' })
  payloadJson: Record<string, unknown>;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;

  @Column({ name: 'processed_at', type: 'datetime', precision: 3, nullable: true })
  processedAt: Date | null;
}

@Entity({ name: 'admin_settings' })
export class AdminSettingEntity extends BaseAuditEntity {
  @Index('ux_admin_settings_key', { unique: true })
  @Column({ name: 'setting_key', type: 'varchar', length: 120 })
  settingKey: string;

  @Column({
    type: 'enum',
    enum: ['billing', 'limits', 'providers', 'security', 'system'],
    default: 'system',
  })
  category: AdminSettingCategory;

  @Column({ name: 'value_json', type: 'json' })
  valueJson: unknown;

  @Column({ type: 'varchar', length: 280, nullable: true })
  description: string | null;

  @Column({ name: 'is_public', type: 'boolean', default: false })
  isPublic: boolean;
}

@Entity({ name: 'feature_flags' })
export class FeatureFlagEntity extends BaseAuditEntity {
  @Index('ux_feature_flags_key', { unique: true })
  @Column({ name: 'flag_key', type: 'varchar', length: 120 })
  flagKey: string;

  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Column({ type: 'varchar', length: 320, nullable: true })
  description: string | null;

  @Column({ name: 'is_enabled', type: 'boolean', default: false })
  isEnabled: boolean;

  @Column({ name: 'rollout_pct', type: 'tinyint', unsigned: true, default: 100 })
  rolloutPct: number;

  @Column({ name: 'rules_json', type: 'json', nullable: true })
  rulesJson: Record<string, unknown> | null;
}

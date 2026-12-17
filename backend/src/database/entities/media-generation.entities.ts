import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseAuditEntity, SoftDeletableAuditEntity } from './base.entity';
import { BrandKitEntity, ProductEntity } from './brand-commerce.entities';
import { OrganizationEntity, ProjectEntity, UserEntity } from './identity.entities';

export type AssetType = 'image' | 'video' | 'audio' | 'logo' | 'font' | 'document';
export type AssetSource = 'upload' | 'generated' | 'brand_extract' | 'shopify';
export type JobType = 'image' | 'video' | 'ugc' | 'render' | 'seo_blog';
export type JobStatus =
  | 'queued'
  | 'processing'
  | 'partially_completed'
  | 'completed'
  | 'failed'
  | 'cancelled';
export type VariantStatus = 'queued' | 'processing' | 'completed' | 'failed';
export type ImageGenMode = 'text_to_image' | 'remix' | 'product_shot';
export type LibraryItemType = 'ugc' | 'video' | 'image' | 'render';
export type LibraryItemStatus = 'Draft' | 'Generating' | 'Ready' | 'Exported' | 'Failed';
export type SeoPostStatus = 'draft' | 'generating' | 'published';

@Entity({ name: 'assets' })
export class AssetEntity extends SoftDeletableAuditEntity {
  @Index('idx_assets_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Index('idx_assets_project_id')
  @Column({ name: 'project_id', type: 'char', length: 36, nullable: true })
  projectId: string | null;

  @ManyToOne(() => ProjectEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'project_id' })
  project: ProjectEntity | null;

  @Column({ name: 'uploaded_by_user_id', type: 'char', length: 36, nullable: true })
  uploadedByUserId: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'uploaded_by_user_id' })
  uploadedByUser: UserEntity | null;

  @Column({
    name: 'asset_type',
    type: 'enum',
    enum: ['image', 'video', 'audio', 'logo', 'font', 'document'],
  })
  assetType: AssetType;

  @Column({
    type: 'enum',
    enum: ['upload', 'generated', 'brand_extract', 'shopify'],
    default: 'upload',
  })
  source: AssetSource;

  @Column({ name: 'storage_provider', type: 'enum', enum: ['s3', 'r2'], default: 'r2' })
  storageProvider: 's3' | 'r2';

  @Column({ type: 'varchar', length: 120 })
  bucket: string;

  @Index('ux_assets_object_key', { unique: true })
  @Column({ name: 'object_key', type: 'varchar', length: 512 })
  objectKey: string;

  @Column({ name: 'public_url', type: 'varchar', length: 1024, nullable: true })
  publicUrl: string | null;

  @Column({ name: 'mime_type', type: 'varchar', length: 120 })
  mimeType: string;

  @Column({ name: 'byte_size', type: 'bigint', unsigned: true, default: 0 })
  byteSize: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  sha256: string | null;

  @Column({ type: 'int', nullable: true })
  width: number | null;

  @Column({ type: 'int', nullable: true })
  height: number | null;

  @Column({ name: 'duration_ms', type: 'int', nullable: true })
  durationMs: number | null;

  @Column({ name: 'metadata_json', type: 'json', nullable: true })
  metadataJson: Record<string, unknown> | null;
}

@Entity({ name: 'generation_jobs' })
@Unique('ux_gen_jobs_org_idempotency', ['organizationId', 'idempotencyKey'])
export class GenerationJobEntity extends SoftDeletableAuditEntity {
  @Index('idx_gen_jobs_org_status')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ name: 'project_id', type: 'char', length: 36, nullable: true })
  projectId: string | null;

  @ManyToOne(() => ProjectEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'project_id' })
  project: ProjectEntity | null;

  @Index('idx_gen_jobs_user_id')
  @Column({ name: 'user_id', type: 'char', length: 36 })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ name: 'brand_kit_id', type: 'char', length: 36, nullable: true })
  brandKitId: string | null;

  @ManyToOne(() => BrandKitEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'brand_kit_id' })
  brandKit: BrandKitEntity | null;

  @Column({ name: 'product_id', type: 'char', length: 36, nullable: true })
  productId: string | null;

  @ManyToOne(() => ProductEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'product_id' })
  product: ProductEntity | null;

  @Column({ name: 'job_type', type: 'enum', enum: ['image', 'video', 'ugc', 'render', 'seo_blog'] })
  jobType: JobType;

  @Index('idx_gen_jobs_status')
  @Column({
    type: 'enum',
    enum: ['queued', 'processing', 'partially_completed', 'completed', 'failed', 'cancelled'],
    default: 'queued',
  })
  status: JobStatus;

  @Column({ name: 'progress_pct', type: 'tinyint', unsigned: true, default: 0 })
  progressPct: number;

  @Column({ name: 'current_stage', type: 'varchar', length: 120, default: 'queued' })
  currentStage: string;

  @Column({ name: 'provider_slug', type: 'varchar', length: 64 })
  providerSlug: string;

  @Column({ name: 'fallback_used', type: 'boolean', default: false })
  fallbackUsed: boolean;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128 })
  idempotencyKey: string;

  @Column({ name: 'prompt_or_script', type: 'text', nullable: true })
  promptOrScript: string | null;

  @Column({ name: 'input_payload_json', type: 'json', nullable: true })
  inputPayloadJson: Record<string, unknown> | null;

  @Column({ name: 'output_summary_json', type: 'json', nullable: true })
  outputSummaryJson: Record<string, unknown> | null;

  @Column({ name: 'credits_reserved', type: 'int', default: 0 })
  creditsReserved: number;

  @Column({ name: 'credits_charged', type: 'int', default: 0 })
  creditsCharged: number;

  @Column({ name: 'error_code', type: 'varchar', length: 64, nullable: true })
  errorCode: string | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;

  @Column({ name: 'started_at', type: 'datetime', precision: 3, nullable: true })
  startedAt: Date | null;

  @Column({ name: 'completed_at', type: 'datetime', precision: 3, nullable: true })
  completedAt: Date | null;
}

@Entity({ name: 'generation_variants' })
export class GenerationVariantEntity extends BaseAuditEntity {
  @Index('idx_gen_variants_job_id')
  @Column({ name: 'generation_job_id', type: 'char', length: 36 })
  generationJobId: string;

  @ManyToOne(() => GenerationJobEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'generation_job_id' })
  generationJob: GenerationJobEntity;

  @Index('idx_gen_variants_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ name: 'variant_index', type: 'int', default: 0 })
  variantIndex: number;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({
    type: 'enum',
    enum: ['queued', 'processing', 'completed', 'failed'],
    default: 'queued',
  })
  status: VariantStatus;

  @Column({ name: 'provider_slug', type: 'varchar', length: 64 })
  providerSlug: string;

  @Column({ name: 'external_task_id', type: 'varchar', length: 160, nullable: true })
  externalTaskId: string | null;

  @Column({ name: 'output_asset_id', type: 'char', length: 36, nullable: true })
  outputAssetId: string | null;

  @ManyToOne(() => AssetEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'output_asset_id' })
  outputAsset: AssetEntity | null;

  @Column({ name: 'preview_url', type: 'varchar', length: 1024, nullable: true })
  previewUrl: string | null;

  @Column({ name: 'aspect_ratio', type: 'varchar', length: 16, default: '9:16' })
  aspectRatio: string;

  @Column({ name: 'duration_label', type: 'varchar', length: 16, nullable: true })
  durationLabel: string | null;

  @Column({ name: 'metadata_json', type: 'json', nullable: true })
  metadataJson: Record<string, unknown> | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;
}

@Entity({ name: 'generated_images' })
export class GeneratedImageEntity extends SoftDeletableAuditEntity {
  @Index('idx_gen_images_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ name: 'project_id', type: 'char', length: 36, nullable: true })
  projectId: string | null;

  @ManyToOne(() => ProjectEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'project_id' })
  project: ProjectEntity | null;

  @Index('idx_gen_images_job_id')
  @Column({ name: 'generation_job_id', type: 'char', length: 36, nullable: true })
  generationJobId: string | null;

  @ManyToOne(() => GenerationJobEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'generation_job_id' })
  generationJob: GenerationJobEntity | null;

  @Column({ name: 'brand_kit_id', type: 'char', length: 36, nullable: true })
  brandKitId: string | null;

  @ManyToOne(() => BrandKitEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'brand_kit_id' })
  brandKit: BrandKitEntity | null;

  @Column({ name: 'asset_id', type: 'char', length: 36, nullable: true })
  assetId: string | null;

  @ManyToOne(() => AssetEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'asset_id' })
  asset: AssetEntity | null;

  @Column({
    type: 'enum',
    enum: ['text_to_image', 'remix', 'product_shot'],
    default: 'text_to_image',
  })
  mode: ImageGenMode;

  @Column({ name: 'provider_slug', type: 'varchar', length: 64 })
  providerSlug: string;

  @Column({ name: 'model_name', type: 'varchar', length: 120 })
  modelName: string;

  @Column({ type: 'text' })
  prompt: string;

  @Column({ name: 'aspect_ratio', type: 'varchar', length: 16, default: '1:1' })
  aspectRatio: string;

  @Column({ type: 'int', default: 1024 })
  width: number;

  @Column({ type: 'int', default: 1024 })
  height: number;

  @Column({ name: 'image_url', type: 'varchar', length: 1024, nullable: true })
  imageUrl: string | null;

  @Column({ name: 'svg_layers_json', type: 'json', nullable: true })
  svgLayersJson: Record<string, unknown>[] | null;

  @Column({
    name: 'export_format',
    type: 'enum',
    enum: ['png', 'jpg', 'webp', 'svg'],
    default: 'png',
  })
  exportFormat: 'png' | 'jpg' | 'webp' | 'svg';

  @Column({ name: 'is_favorited', type: 'boolean', default: false })
  isFavorited: boolean;
}

@Entity({ name: 'generated_videos' })
export class GeneratedVideoEntity extends SoftDeletableAuditEntity {
  @Index('idx_gen_videos_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ name: 'project_id', type: 'char', length: 36, nullable: true })
  projectId: string | null;

  @ManyToOne(() => ProjectEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'project_id' })
  project: ProjectEntity | null;

  @Index('idx_gen_videos_job_id')
  @Column({ name: 'generation_job_id', type: 'char', length: 36, nullable: true })
  generationJobId: string | null;

  @ManyToOne(() => GenerationJobEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'generation_job_id' })
  generationJob: GenerationJobEntity | null;

  @Column({ name: 'brand_kit_id', type: 'char', length: 36, nullable: true })
  brandKitId: string | null;

  @ManyToOne(() => BrandKitEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'brand_kit_id' })
  brandKit: BrandKitEntity | null;

  @Column({ name: 'asset_id', type: 'char', length: 36, nullable: true })
  assetId: string | null;

  @ManyToOne(() => AssetEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'asset_id' })
  asset: AssetEntity | null;

  @Column({ name: 'provider_slug', type: 'varchar', length: 64, default: 'fal_ai' })
  providerSlug: string;

  @Column({ name: 'model_name', type: 'varchar', length: 120 })
  modelName: string;

  @Column({ type: 'text' })
  prompt: string;

  @Column({ name: 'duration_sec', type: 'int', default: 15 })
  durationSec: number;

  @Column({
    type: 'enum',
    enum: ['360p', '720p', '1080p', '4k'],
    default: '1080p',
  })
  resolution: '360p' | '720p' | '1080p' | '4k';

  @Column({ name: 'aspect_ratio', type: 'varchar', length: 16, default: '9:16' })
  aspectRatio: string;

  @Column({ name: 'video_url', type: 'varchar', length: 1024, nullable: true })
  videoUrl: string | null;

  @Column({ name: 'thumbnail_url', type: 'varchar', length: 1024, nullable: true })
  thumbnailUrl: string | null;

  @Column({ name: 'caption_preview', type: 'varchar', length: 280, nullable: true })
  captionPreview: string | null;

  @Column({ name: 'has_audio', type: 'boolean', default: true })
  hasAudio: boolean;

  @Column({
    type: 'enum',
    enum: ['queued', 'processing', 'completed', 'failed'],
    default: 'queued',
  })
  status: VariantStatus;
}

@Entity({ name: 'ugc_jobs' })
export class UgcJobEntity extends SoftDeletableAuditEntity {
  @Index('idx_ugc_jobs_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ name: 'project_id', type: 'char', length: 36, nullable: true })
  projectId: string | null;

  @ManyToOne(() => ProjectEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'project_id' })
  project: ProjectEntity | null;

  @Index('idx_ugc_jobs_gen_job_id')
  @Column({ name: 'generation_job_id', type: 'char', length: 36 })
  generationJobId: string;

  @ManyToOne(() => GenerationJobEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'generation_job_id' })
  generationJob: GenerationJobEntity;

  @Column({ name: 'brand_kit_id', type: 'char', length: 36, nullable: true })
  brandKitId: string | null;

  @ManyToOne(() => BrandKitEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'brand_kit_id' })
  brandKit: BrandKitEntity | null;

  @Column({ name: 'provider_slug', type: 'enum', enum: ['heygen', 'creatify'], default: 'heygen' })
  providerSlug: 'heygen' | 'creatify';

  @Index('idx_ugc_jobs_external_id')
  @Column({ name: 'external_job_id', type: 'varchar', length: 160, nullable: true })
  externalJobId: string | null;

  @Column({ name: 'actor_id', type: 'varchar', length: 64 })
  actorId: string;

  @Column({ name: 'actor_name', type: 'varchar', length: 120 })
  actorName: string;

  @Column({ name: 'script_text', type: 'varchar', length: 500, nullable: true })
  scriptText: string | null;

  @Column({ name: 'audio_asset_id', type: 'char', length: 36, nullable: true })
  audioAssetId: string | null;

  @ManyToOne(() => AssetEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'audio_asset_id' })
  audioAsset: AssetEntity | null;

  @Column({
    name: 'aspect_ratio',
    type: 'enum',
    enum: ['9:16', '16:9', '1:1', '4:5'],
    default: '9:16',
  })
  aspectRatio: '9:16' | '16:9' | '1:1' | '4:5';

  @Column({ name: 'duration_label', type: 'varchar', length: 16, default: '15s' })
  durationLabel: string;

  @Column({ name: 'voice_style', type: 'varchar', length: 80, default: 'Natural US' })
  voiceStyle: string;

  @Column({ name: 'caption_style', type: 'varchar', length: 80, default: 'Bold Pop' })
  captionStyle: string;

  @Column({ name: 'hook_quote', type: 'varchar', length: 240, nullable: true })
  hookQuote: string | null;

  @Column({ name: 'output_asset_id', type: 'char', length: 36, nullable: true })
  outputAssetId: string | null;

  @ManyToOne(() => AssetEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'output_asset_id' })
  outputAsset: AssetEntity | null;

  @Column({ name: 'video_url', type: 'varchar', length: 1024, nullable: true })
  videoUrl: string | null;

  @Column({ name: 'thumbnail_url', type: 'varchar', length: 1024, nullable: true })
  thumbnailUrl: string | null;

  @Column({
    type: 'enum',
    enum: ['queued', 'processing', 'completed', 'failed'],
    default: 'queued',
  })
  status: VariantStatus;

  @Column({ name: 'provider_payload_json', type: 'json', nullable: true })
  providerPayloadJson: Record<string, unknown> | null;
}

@Entity({ name: 'renders' })
export class RenderEntity extends SoftDeletableAuditEntity {
  @Index('idx_renders_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ name: 'project_id', type: 'char', length: 36, nullable: true })
  projectId: string | null;

  @ManyToOne(() => ProjectEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'project_id' })
  project: ProjectEntity | null;

  @Index('idx_renders_gen_job_id')
  @Column({ name: 'generation_job_id', type: 'char', length: 36, nullable: true })
  generationJobId: string | null;

  @ManyToOne(() => GenerationJobEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'generation_job_id' })
  generationJob: GenerationJobEntity | null;

  @Column({ name: 'provider_slug', type: 'varchar', length: 64, default: 'shotstack' })
  providerSlug: string;

  @Index('idx_renders_external_id')
  @Column({ name: 'external_render_id', type: 'varchar', length: 160, nullable: true })
  externalRenderId: string | null;

  @Column({ name: 'template_id', type: 'varchar', length: 120, nullable: true })
  templateId: string | null;

  @Column({ name: 'variant_count', type: 'int', default: 1 })
  variantCount: number;

  @Column({ type: 'varchar', length: 16, default: '1080p' })
  resolution: string;

  @Column({ name: 'aspect_ratio', type: 'varchar', length: 16, default: '9:16' })
  aspectRatio: string;

  @Column({ name: 'timeline_json', type: 'json' })
  timelineJson: Record<string, unknown>;

  @Column({ name: 'output_asset_id', type: 'char', length: 36, nullable: true })
  outputAssetId: string | null;

  @ManyToOne(() => AssetEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'output_asset_id' })
  outputAsset: AssetEntity | null;

  @Column({ name: 'output_url', type: 'varchar', length: 1024, nullable: true })
  outputUrl: string | null;

  @Column({ name: 'thumbnail_url', type: 'varchar', length: 1024, nullable: true })
  thumbnailUrl: string | null;

  @Column({ name: 'render_duration_ms', type: 'int', nullable: true })
  renderDurationMs: number | null;

  @Column({
    type: 'enum',
    enum: ['queued', 'processing', 'completed', 'failed'],
    default: 'queued',
  })
  status: VariantStatus;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;
}

@Entity({ name: 'library_items' })
export class LibraryItemEntity extends SoftDeletableAuditEntity {
  @Index('idx_library_items_org_type')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ name: 'project_id', type: 'char', length: 36, nullable: true })
  projectId: string | null;

  @ManyToOne(() => ProjectEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'project_id' })
  project: ProjectEntity | null;

  @Column({ name: 'user_id', type: 'char', length: 36 })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ name: 'brand_kit_id', type: 'char', length: 36, nullable: true })
  brandKitId: string | null;

  @ManyToOne(() => BrandKitEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'brand_kit_id' })
  brandKit: BrandKitEntity | null;

  @Column({ name: 'generation_job_id', type: 'char', length: 36, nullable: true })
  generationJobId: string | null;

  @ManyToOne(() => GenerationJobEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'generation_job_id' })
  generationJob: GenerationJobEntity | null;

  @Column({ name: 'asset_id', type: 'char', length: 36, nullable: true })
  assetId: string | null;

  @ManyToOne(() => AssetEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'asset_id' })
  asset: AssetEntity | null;

  @Column({ name: 'item_type', type: 'enum', enum: ['ugc', 'video', 'image', 'render'] })
  itemType: LibraryItemType;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ name: 'brand_name', type: 'varchar', length: 160 })
  brandName: string;

  @Column({ type: 'varchar', length: 120, default: 'TikTok & Reels' })
  channel: string;

  @Column({ name: 'aspect_ratio', type: 'varchar', length: 16, default: '9:16' })
  aspectRatio: string;

  @Column({ name: 'badge_label', type: 'varchar', length: 48, default: 'UGC 9:16' })
  badgeLabel: string;

  @Column({
    type: 'enum',
    enum: ['Draft', 'Generating', 'Ready', 'Exported', 'Failed'],
    default: 'Ready',
  })
  status: LibraryItemStatus;

  @Column({ name: 'duration_label', type: 'varchar', length: 16, nullable: true })
  durationLabel: string | null;

  @Column({ name: 'thumbnail_url', type: 'varchar', length: 1024, nullable: true })
  thumbnailUrl: string | null;

  @Column({ name: 'media_url', type: 'varchar', length: 1024, nullable: true })
  mediaUrl: string | null;

  @Column({ name: 'prompt_or_script', type: 'text', nullable: true })
  promptOrScript: string | null;

  @Column({ name: 'canvas_layers_json', type: 'json', nullable: true })
  canvasLayersJson: Record<string, unknown>[] | null;

  @Column({ name: 'is_favorite', type: 'boolean', default: false })
  isFavorite: boolean;
}

@Entity({ name: 'public_shares' })
export class PublicShareEntity extends SoftDeletableAuditEntity {
  @Index('idx_public_shares_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Index('idx_public_shares_item_id')
  @Column({ name: 'library_item_id', type: 'char', length: 36 })
  libraryItemId: string;

  @ManyToOne(() => LibraryItemEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'library_item_id' })
  libraryItem: LibraryItemEntity;

  @Column({ name: 'created_by_user_id', type: 'char', length: 36 })
  createdByUserId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by_user_id' })
  createdByUser: UserEntity;

  @Index('ux_public_shares_slug', { unique: true })
  @Column({ name: 'share_slug', type: 'varchar', length: 64 })
  shareSlug: string;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ name: 'is_public', type: 'boolean', default: true })
  isPublic: boolean;

  @Column({ name: 'allow_remix', type: 'boolean', default: true })
  allowRemix: boolean;

  @Column({ name: 'view_count', type: 'int', default: 0 })
  viewCount: number;

  @Column({ name: 'expires_at', type: 'datetime', precision: 3, nullable: true })
  expiresAt: Date | null;

  @Column({ name: 'password_hash', type: 'varchar', length: 255, nullable: true })
  passwordHash: string | null;
}

@Entity({ name: 'seo_blog_posts' })
@Unique('ux_seo_posts_org_slug', ['organizationId', 'slug'])
export class SeoBlogPostEntity extends SoftDeletableAuditEntity {
  @Index('idx_seo_posts_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ name: 'brand_kit_id', type: 'char', length: 36, nullable: true })
  brandKitId: string | null;

  @ManyToOne(() => BrandKitEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'brand_kit_id' })
  brandKit: BrandKitEntity | null;

  @Column({ name: 'user_id', type: 'char', length: 36 })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'varchar', length: 255 })
  slug: string;

  @Column({ name: 'target_keyword', type: 'varchar', length: 160 })
  targetKeyword: string;

  @Column({ type: 'varchar', length: 20, default: 'en-US' })
  language: string;

  @Column({ type: 'varchar', length: 80, default: 'Editorial' })
  tone: string;

  @Column({ name: 'outline_json', type: 'json', nullable: true })
  outlineJson: string[] | null;

  @Column({ name: 'content_markdown', type: 'mediumtext', nullable: true })
  contentMarkdown: string | null;

  @Column({ name: 'meta_description', type: 'varchar', length: 320, nullable: true })
  metaDescription: string | null;

  @Column({ type: 'enum', enum: ['draft', 'generating', 'published'], default: 'draft' })
  status: SeoPostStatus;

  @Column({ name: 'word_count', type: 'int', default: 0 })
  wordCount: number;

  @Column({ name: 'published_at', type: 'datetime', precision: 3, nullable: true })
  publishedAt: Date | null;
}

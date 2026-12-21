import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { SoftDeletableAuditEntity } from './base.entity';
import { BrandKitEntity } from './brand-commerce.entities';
import { OrganizationEntity, ProjectEntity, UserEntity } from './identity.entities';
import { GenerationJobEntity, LibraryItemEntity, UgcJobEntity } from './media-generation.entities';

export type LocalizationJobStatus = 'queued' | 'processing' | 'completed' | 'failed';
export type LocalizationDubbingProvider = 'heygen' | 'script_only';

@Entity({ name: 'localization_jobs' })
export class LocalizationJobEntity extends SoftDeletableAuditEntity {
  @Index('idx_localization_jobs_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ name: 'user_id', type: 'char', length: 36 })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ name: 'project_id', type: 'char', length: 36, nullable: true })
  projectId: string | null;

  @ManyToOne(() => ProjectEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'project_id' })
  project: ProjectEntity | null;

  @Column({ name: 'brand_kit_id', type: 'char', length: 36, nullable: true })
  brandKitId: string | null;

  @ManyToOne(() => BrandKitEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'brand_kit_id' })
  brandKit: BrandKitEntity | null;

  @Column({ name: 'source_library_item_id', type: 'char', length: 36, nullable: true })
  sourceLibraryItemId: string | null;

  @ManyToOne(() => LibraryItemEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'source_library_item_id' })
  sourceLibraryItem: LibraryItemEntity | null;

  @Column({ name: 'source_ugc_job_id', type: 'char', length: 36, nullable: true })
  sourceUgcJobId: string | null;

  @ManyToOne(() => UgcJobEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'source_ugc_job_id' })
  sourceUgcJob: UgcJobEntity | null;

  @Column({ name: 'generation_job_id', type: 'char', length: 36, nullable: true })
  generationJobId: string | null;

  @ManyToOne(() => GenerationJobEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'generation_job_id' })
  generationJob: GenerationJobEntity | null;

  @Index('idx_localization_jobs_batch_id')
  @Column({ name: 'batch_id', type: 'char', length: 36 })
  batchId: string;

  @Column({ name: 'source_language', type: 'varchar', length: 32, default: 'en-US' })
  sourceLanguage: string;

  @Column({ name: 'target_language', type: 'varchar', length: 64 })
  targetLanguage: string;

  @Column({ name: 'target_locale', type: 'varchar', length: 32 })
  targetLocale: string;

  @Column({ name: 'target_currency', type: 'varchar', length: 8, nullable: true })
  targetCurrency: string | null;

  @Column({ name: 'source_script', type: 'text' })
  sourceScript: string;

  @Column({ name: 'localized_script', type: 'text' })
  localizedScript: string;

  @Column({ name: 'localized_hook', type: 'varchar', length: 280, nullable: true })
  localizedHook: string | null;

  @Column({ name: 'localized_cta', type: 'varchar', length: 80, nullable: true })
  localizedCta: string | null;

  @Column({ name: 'localized_price_display', type: 'varchar', length: 64, nullable: true })
  localizedPriceDisplay: string | null;

  @Column({ name: 'source_video_url', type: 'varchar', length: 1024, nullable: true })
  sourceVideoUrl: string | null;

  @Column({ name: 'dubbed_video_url', type: 'varchar', length: 1024, nullable: true })
  dubbedVideoUrl: string | null;

  @Column({
    name: 'dubbing_provider_slug',
    type: 'enum',
    enum: ['heygen', 'script_only'],
    default: 'script_only',
  })
  dubbingProviderSlug: LocalizationDubbingProvider;

  @Column({ name: 'lip_sync_enabled', type: 'boolean', default: false })
  lipSyncEnabled: boolean;

  @Column({ name: 'external_provider_job_id', type: 'varchar', length: 160, nullable: true })
  externalProviderJobId: string | null;

  @Column({
    type: 'enum',
    enum: ['queued', 'processing', 'completed', 'failed'],
    default: 'completed',
  })
  status: LocalizationJobStatus;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;

  @Column({ name: 'metadata_json', type: 'json', nullable: true })
  metadataJson: Record<string, unknown> | null;
}

import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { SoftDeletableAuditEntity } from './base.entity';
import { OrganizationEntity, ProjectEntity, UserEntity } from './identity.entities';
import { LibraryItemEntity } from './media-generation.entities';

export type SocialPlatform = 'meta' | 'tiktok' | 'youtube' | 'instagram' | 'linkedin' | 'pinterest';
export type CampaignObjective = 'conversions' | 'traffic' | 'awareness' | 'leads';
export type CampaignStatus = 'draft' | 'scheduled' | 'publishing' | 'active' | 'paused' | 'failed';

@Entity({ name: 'social_accounts' })
@Unique('ux_social_accounts_org_platform', ['organizationId', 'platform'])
export class SocialAccountEntity extends SoftDeletableAuditEntity {
  @Index('idx_social_accounts_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({
    type: 'enum',
    enum: ['meta', 'tiktok', 'youtube', 'instagram', 'linkedin', 'pinterest'],
  })
  platform: SocialPlatform;

  @Column({ name: 'account_name', type: 'varchar', length: 160 })
  accountName: string;

  @Column({ name: 'handle_or_summary', type: 'varchar', length: 255 })
  handleOrSummary: string;

  @Column({ name: 'external_account_id', type: 'varchar', length: 160, nullable: true })
  externalAccountId: string | null;

  @Column({ name: 'channel_spec', type: 'varchar', length: 120, default: 'Feed & Reels' })
  channelSpec: string;

  @Column({ name: 'is_connected', type: 'boolean', default: false })
  isConnected: boolean;

  @Column({ name: 'access_token_enc', type: 'text', nullable: true })
  accessTokenEnc: string | null;

  @Column({ name: 'refresh_token_enc', type: 'text', nullable: true })
  refreshTokenEnc: string | null;

  @Column({ name: 'token_expires_at', type: 'datetime', precision: 3, nullable: true })
  tokenExpiresAt: Date | null;

  @Column({ name: 'scopes_json', type: 'json', nullable: true })
  scopesJson: string[] | null;
}

@Entity({ name: 'ad_campaigns' })
export class AdCampaignEntity extends SoftDeletableAuditEntity {
  @Index('idx_ad_campaigns_org_id')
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

  @Column({ name: 'social_account_id', type: 'char', length: 36, nullable: true })
  socialAccountId: string | null;

  @ManyToOne(() => SocialAccountEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'social_account_id' })
  socialAccount: SocialAccountEntity | null;

  @Column({ name: 'library_item_id', type: 'char', length: 36, nullable: true })
  libraryItemId: string | null;

  @ManyToOne(() => LibraryItemEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'library_item_id' })
  libraryItem: LibraryItemEntity | null;

  @Column({ name: 'created_by_user_id', type: 'char', length: 36 })
  createdByUserId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by_user_id' })
  createdByUser: UserEntity;

  @Column({ name: 'campaign_name', type: 'varchar', length: 200 })
  campaignName: string;

  @Column({
    type: 'enum',
    enum: ['conversions', 'traffic', 'awareness', 'leads'],
    default: 'conversions',
  })
  objective: CampaignObjective;

  @Column({ name: 'daily_budget_cents', type: 'int', default: 5000 })
  dailyBudgetCents: number;

  @Column({ type: 'varchar', length: 8, default: 'USD' })
  currency: string;

  @Column({ name: 'targeting_json', type: 'json', nullable: true })
  targetingJson: Record<string, unknown> | null;

  @Column({ name: 'creative_config_json', type: 'json', nullable: true })
  creativeConfigJson: Record<string, unknown> | null;

  @Column({ name: 'external_campaign_id', type: 'varchar', length: 160, nullable: true })
  externalCampaignId: string | null;

  @Column({
    type: 'enum',
    enum: ['draft', 'scheduled', 'publishing', 'active', 'paused', 'failed'],
    default: 'draft',
  })
  status: CampaignStatus;

  @Column({ name: 'published_at', type: 'datetime', precision: 3, nullable: true })
  publishedAt: Date | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;
}

export type AdPerformanceTag = 'winner' | 'promising' | 'fatigue' | 'underperforming' | 'learning';
export type AdMetricSource = 'manual' | 'meta_api' | 'tiktok_api';

@Entity({ name: 'ad_campaign_metrics' })
export class AdCampaignMetricEntity extends SoftDeletableAuditEntity {
  @Index('idx_ad_campaign_metrics_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Index('idx_ad_campaign_metrics_campaign_id')
  @Column({ name: 'campaign_id', type: 'char', length: 36 })
  campaignId: string;

  @ManyToOne(() => AdCampaignEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'campaign_id' })
  campaign: AdCampaignEntity;

  @Column({
    type: 'enum',
    enum: ['meta', 'tiktok', 'youtube', 'instagram', 'linkedin', 'pinterest'],
    default: 'meta',
  })
  platform: SocialPlatform;

  @Column({ name: 'date_start', type: 'date' })
  dateStart: string;

  @Column({ name: 'date_end', type: 'date' })
  dateEnd: string;

  @Column({ type: 'int', default: 0 })
  impressions: number;

  @Column({ type: 'int', default: 0 })
  clicks: number;

  @Column({ name: 'video_views_3s', type: 'int', default: 0 })
  videoViews3s: number;

  @Column({ name: 'video_thru_plays', type: 'int', default: 0 })
  videoThruPlays: number;

  @Column({ type: 'int', default: 0 })
  conversions: number;

  @Column({ name: 'spend_cents', type: 'int', default: 0 })
  spendCents: number;

  @Column({ name: 'revenue_cents', type: 'int', default: 0 })
  revenueCents: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, default: 0 })
  frequency: string;

  @Column({ name: 'ctr_pct', type: 'decimal', precision: 8, scale: 4, default: 0 })
  ctrPct: string;

  @Column({ name: 'hook_rate_pct', type: 'decimal', precision: 8, scale: 4, default: 0 })
  hookRatePct: string;

  @Column({ name: 'hold_rate_pct', type: 'decimal', precision: 8, scale: 4, default: 0 })
  holdRatePct: string;

  @Column({ type: 'decimal', precision: 8, scale: 4, default: 0 })
  roas: string;

  @Column({ name: 'cpa_cents', type: 'int', default: 0 })
  cpaCents: number;

  @Column({
    name: 'performance_tag',
    type: 'enum',
    enum: ['winner', 'promising', 'fatigue', 'underperforming', 'learning'],
    default: 'learning',
  })
  performanceTag: AdPerformanceTag;

  @Column({
    type: 'enum',
    enum: ['manual', 'meta_api', 'tiktok_api'],
    default: 'manual',
  })
  source: AdMetricSource;

  @Column({ name: 'raw_payload_json', type: 'json', nullable: true })
  rawPayloadJson: Record<string, unknown> | null;
}

import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { SoftDeletableAuditEntity } from './base.entity';
import { OrganizationEntity, ProjectEntity } from './identity.entities';

export type ProductSource = 'Shopify' | 'URL Import' | 'Manual';
export type CompetitorTag = 'UGC' | 'Video' | 'Static';
export type CompetitorBadgeTone = 'yellow' | 'blue' | 'pink';
export type CompetitorPlatform = 'Meta' | 'TikTok' | 'YouTube';

@Entity({ name: 'brand_kits' })
export class BrandKitEntity extends SoftDeletableAuditEntity {
  @Index('idx_brand_kits_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Index('idx_brand_kits_project_id')
  @Column({ name: 'project_id', type: 'char', length: 36, nullable: true })
  projectId: string | null;

  @ManyToOne(() => ProjectEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'project_id' })
  project: ProjectEntity | null;

  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Column({ type: 'varchar', length: 255 })
  domain: string;

  @Column({ type: 'varchar', length: 160, default: 'E-Commerce' })
  industry: string;

  @Column({ name: 'logo_url', type: 'varchar', length: 1024, nullable: true })
  logoUrl: string | null;

  @Column({ name: 'primary_color', type: 'varchar', length: 16, default: '#141414' })
  primaryColor: string;

  @Column({ name: 'secondary_color', type: 'varchar', length: 16, default: '#EB6308' })
  secondaryColor: string;

  @Column({ name: 'badge_tint', type: 'varchar', length: 16, default: '#FFE27A' })
  badgeTint: string;

  @Column({ name: 'canvas_color', type: 'varchar', length: 16, default: '#FAF8F4' })
  canvasColor: string;

  @Column({ type: 'varchar', length: 120, default: 'Bricolage Grotesque' })
  font: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  tagline: string;

  @Column({ name: 'voice_tone', type: 'varchar', length: 120, default: 'Direct & Plain-Spoken' })
  voiceTone: string;

  @Column({ type: 'text', nullable: true })
  guidelines: string | null;

  @Column({ name: 'preview_headline', type: 'varchar', length: 255, default: '' })
  previewHeadline: string;

  @Column({ name: 'preview_body', type: 'text', nullable: true })
  previewBody: string | null;

  @Column({ name: 'product_count', type: 'int', default: 0 })
  productCount: number;

  @Column({ name: 'ad_count', type: 'int', default: 0 })
  adCount: number;

  @Column({ name: 'extracted_source_url', type: 'varchar', length: 1024, nullable: true })
  extractedSourceUrl: string | null;
}

@Entity({ name: 'products' })
export class ProductEntity extends SoftDeletableAuditEntity {
  @Index('idx_products_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Index('idx_products_brand_kit_id')
  @Column({ name: 'brand_kit_id', type: 'char', length: 36, nullable: true })
  brandKitId: string | null;

  @ManyToOne(() => BrandKitEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'brand_kit_id' })
  brandKit: BrandKitEntity | null;

  @Index('idx_products_external_id')
  @Column({ name: 'external_id', type: 'varchar', length: 160, nullable: true })
  externalId: string | null;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 160 })
  brand: string;

  @Column({ name: 'price_display', type: 'varchar', length: 32, default: '$0' })
  priceDisplay: string;

  @Column({ name: 'price_cents', type: 'int', default: 0 })
  priceCents: number;

  @Column({ type: 'varchar', length: 8, default: 'USD' })
  currency: string;

  @Column({ type: 'varchar', length: 80, default: 'General' })
  category: string;

  @Column({
    type: 'enum',
    enum: ['Shopify', 'URL Import', 'Manual'],
    default: 'Manual',
  })
  source: ProductSource;

  @Column({ name: 'in_stock', type: 'boolean', default: true })
  inStock: boolean;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'image_url', type: 'varchar', length: 1024, nullable: true })
  imageUrl: string | null;

  @Column({ name: 'product_url', type: 'varchar', length: 1024, nullable: true })
  productUrl: string | null;

  @Column({ name: 'ads_generated', type: 'int', default: 0 })
  adsGenerated: number;

  @Column({ name: 'metadata_json', type: 'json', nullable: true })
  metadataJson: Record<string, unknown> | null;
}

@Entity({ name: 'tracked_competitors' })
export class TrackedCompetitorEntity extends SoftDeletableAuditEntity {
  @Index('idx_tracked_competitors_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  domain: string | null;

  @Column({ name: 'active_ads', type: 'int', default: 0 })
  activeAds: number;

  @Column({ name: 'avg_days', type: 'int', default: 0 })
  avgDays: number;

  @Column({ name: 'primary_tag', type: 'enum', enum: ['UGC', 'Video', 'Static'], default: 'UGC' })
  primaryTag: CompetitorTag;

  @Column({ name: 'badge_tone', type: 'enum', enum: ['yellow', 'blue', 'pink'], default: 'yellow' })
  badgeTone: CompetitorBadgeTone;

  @Column({ name: 'thumbnail_url', type: 'varchar', length: 1024, nullable: true })
  thumbnailUrl: string | null;

  @Column({ name: 'last_synced_at', type: 'datetime', precision: 3, nullable: true })
  lastSyncedAt: Date | null;
}

@Entity({ name: 'competitor_ads' })
export class CompetitorAdEntity extends SoftDeletableAuditEntity {
  @Index('idx_competitor_ads_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Index('idx_competitor_ads_competitor_id')
  @Column({ name: 'competitor_id', type: 'char', length: 36, nullable: true })
  competitorId: string | null;

  @ManyToOne(() => TrackedCompetitorEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'competitor_id' })
  competitor: TrackedCompetitorEntity | null;

  @Column({ name: 'competitor_name', type: 'varchar', length: 160 })
  competitorName: string;

  @Column({ type: 'enum', enum: ['Meta', 'TikTok', 'YouTube'], default: 'Meta' })
  platform: CompetitorPlatform;

  @Column({ name: 'format_label', type: 'varchar', length: 64 })
  formatLabel: string;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ name: 'days_active', type: 'int', default: 1 })
  daysActive: number;

  @Column({ name: 'hook', type: 'text' })
  hook: string;

  @Column({ name: 'full_script', type: 'text', nullable: true })
  fullScript: string | null;

  @Column({ name: 'cta_label', type: 'varchar', length: 64, nullable: true })
  ctaLabel: string | null;

  @Column({ name: 'pitch_angle', type: 'varchar', length: 120, nullable: true })
  pitchAngle: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  tone: string | null;

  @Column({ name: 'visual_style', type: 'varchar', length: 255, nullable: true })
  visualStyle: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  pacing: string | null;

  @Column({ name: 'ad_url', type: 'varchar', length: 1024, nullable: true })
  adUrl: string | null;

  @Column({ name: 'video_url', type: 'varchar', length: 1024, nullable: true })
  videoUrl: string | null;

  @Column({ name: 'thumbnail_url', type: 'varchar', length: 1024, nullable: true })
  thumbnailUrl: string | null;

  @Column({ name: 'aspect_ratio', type: 'varchar', length: 16, default: '9:16' })
  aspectRatio: string;

  @Column({ name: 'external_ad_id', type: 'varchar', length: 160, nullable: true })
  externalAdId: string | null;

  @Column({ name: 'is_saved', type: 'boolean', default: false })
  isSaved: boolean;
}

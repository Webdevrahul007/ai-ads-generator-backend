export * from './base.entity';
export * from './identity.entities';
export * from './brand-commerce.entities';
export * from './media-generation.entities';
export * from './social-ads.entities';
export * from './localization.entities';
export * from './platform-admin.entities';
export * from './billing.entities';

import {
  OrganizationEntity,
  OrganizationMemberEntity,
  ProjectEntity,
  UserEntity,
  UserOAuthIdentityEntity,
  UserSessionEntity,
} from './identity.entities';
import {
  BrandKitEntity,
  CompetitorAdEntity,
  ProductEntity,
  TrackedCompetitorEntity,
} from './brand-commerce.entities';
import {
  AssetEntity,
  GeneratedImageEntity,
  GeneratedVideoEntity,
  GenerationJobEntity,
  GenerationVariantEntity,
  LibraryItemEntity,
  PublicShareEntity,
  RenderEntity,
  SeoBlogPostEntity,
  UgcJobEntity,
} from './media-generation.entities';
import {
  AdCampaignEntity,
  AdCampaignMetricEntity,
  SocialAccountEntity,
} from './social-ads.entities';
import { LocalizationJobEntity } from './localization.entities';
import {
  AdminSettingEntity,
  FeatureFlagEntity,
  ProviderEntity,
  ProviderSettingEntity,
  QueueJobRecordEntity,
  WebhookEventEntity,
} from './platform-admin.entities';
import {
  PaymentHistoryEntity,
  PricingPlanEntity,
  SubscriptionEntity,
  UsageLogEntity,
} from './billing.entities';

export const ALL_DATABASE_ENTITIES = [
  UserEntity,
  UserOAuthIdentityEntity,
  UserSessionEntity,
  OrganizationEntity,
  OrganizationMemberEntity,
  ProjectEntity,
  BrandKitEntity,
  ProductEntity,
  TrackedCompetitorEntity,
  CompetitorAdEntity,
  AssetEntity,
  GenerationJobEntity,
  GenerationVariantEntity,
  GeneratedImageEntity,
  GeneratedVideoEntity,
  UgcJobEntity,
  RenderEntity,
  LibraryItemEntity,
  PublicShareEntity,
  SeoBlogPostEntity,
  LocalizationJobEntity,
  SocialAccountEntity,
  AdCampaignEntity,
  AdCampaignMetricEntity,
  ProviderEntity,
  ProviderSettingEntity,
  QueueJobRecordEntity,
  WebhookEventEntity,
  AdminSettingEntity,
  FeatureFlagEntity,
  PricingPlanEntity,
  SubscriptionEntity,
  PaymentHistoryEntity,
  UsageLogEntity,
] as const;

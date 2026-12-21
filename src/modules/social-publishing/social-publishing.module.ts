import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectEntity } from '../../database/entities/identity.entities';
import { LibraryItemEntity } from '../../database/entities/media-generation.entities';
import {
  AdCampaignEntity,
  AdCampaignMetricEntity,
  SocialAccountEntity,
} from '../../database/entities/social-ads.entities';
import { AdPerformanceController } from './ad-performance.controller';
import { AdPerformanceService } from './ad-performance.service';
import {
  AdsUploadController,
  SocialOAuthCallbackController,
  WorkspaceSocialAccountsController,
} from './social-publishing.controller';
import { SocialPublishingService } from './social-publishing.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SocialAccountEntity,
      AdCampaignEntity,
      AdCampaignMetricEntity,
      LibraryItemEntity,
      ProjectEntity,
    ]),
  ],
  controllers: [
    WorkspaceSocialAccountsController,
    SocialOAuthCallbackController,
    AdsUploadController,
    AdPerformanceController,
  ],
  providers: [SocialPublishingService, AdPerformanceService],
  exports: [SocialPublishingService, AdPerformanceService],
})
export class SocialPublishingModule {}

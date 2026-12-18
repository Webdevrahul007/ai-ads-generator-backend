import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectEntity } from '../../database/entities/identity.entities';
import { LibraryItemEntity } from '../../database/entities/media-generation.entities';
import {
  AdCampaignEntity,
  SocialAccountEntity,
} from '../../database/entities/social-ads.entities';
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
      LibraryItemEntity,
      ProjectEntity,
    ]),
  ],
  controllers: [
    WorkspaceSocialAccountsController,
    SocialOAuthCallbackController,
    AdsUploadController,
  ],
  providers: [SocialPublishingService],
  exports: [SocialPublishingService],
})
export class SocialPublishingModule {}

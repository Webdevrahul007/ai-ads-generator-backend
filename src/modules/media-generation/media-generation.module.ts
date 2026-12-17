import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BrandKitEntity, ProductEntity } from '../../database/entities/brand-commerce.entities';
import {
  AssetEntity,
  GenerationJobEntity,
  GenerationVariantEntity,
  LibraryItemEntity,
  PublicShareEntity,
  RenderEntity,
  UgcJobEntity,
} from '../../database/entities/media-generation.entities';
import { FeatureFlagEntity } from '../../database/entities/platform-admin.entities';
import { GenerationQuotaService } from './generation-quota.service';
import { LibrarySharesService } from './library-shares.service';
import {
  MediaGenerationController,
  PublicSharesViewerController,
} from './media-generation.controller';
import { MediaGenerationService } from './media-generation.service';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      FeatureFlagEntity,
      GenerationJobEntity,
      GenerationVariantEntity,
      RenderEntity,
      UgcJobEntity,
      AssetEntity,
      LibraryItemEntity,
      PublicShareEntity,
      BrandKitEntity,
      ProductEntity,
    ]),
  ],
  controllers: [MediaGenerationController, PublicSharesViewerController],
  providers: [GenerationQuotaService, MediaGenerationService, LibrarySharesService],
  exports: [GenerationQuotaService, MediaGenerationService, LibrarySharesService],
})
export class MediaGenerationModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BrandKitEntity } from '../../database/entities/brand-commerce.entities';
import { LocalizationJobEntity } from '../../database/entities/localization.entities';
import {
  LibraryItemEntity,
  UgcJobEntity,
} from '../../database/entities/media-generation.entities';
import { LocalizationController } from './localization.controller';
import { LocalizationService } from './localization.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LocalizationJobEntity,
      BrandKitEntity,
      LibraryItemEntity,
      UgcJobEntity,
    ]),
  ],
  controllers: [LocalizationController],
  providers: [LocalizationService],
  exports: [LocalizationService],
})
export class LocalizationModule {}

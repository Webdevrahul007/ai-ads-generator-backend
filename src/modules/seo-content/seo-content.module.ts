import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BrandKitEntity } from '../../database/entities/brand-commerce.entities';
import {
  GenerationJobEntity,
  SeoBlogPostEntity,
} from '../../database/entities/media-generation.entities';
import { SeoContentController } from './seo-content.controller';
import { SeoContentService } from './seo-content.service';

@Module({
  imports: [TypeOrmModule.forFeature([SeoBlogPostEntity, BrandKitEntity, GenerationJobEntity])],
  controllers: [SeoContentController],
  providers: [SeoContentService],
  exports: [SeoContentService],
})
export class SeoContentModule {}

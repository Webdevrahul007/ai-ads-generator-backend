import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UgcJobEntity } from '../../database/entities/media-generation.entities';
import { UgcGenerationController } from './ugc-generation.controller';
import { UgcGenerationService } from './ugc-generation.service';

@Module({
  imports: [TypeOrmModule.forFeature([UgcJobEntity])],
  controllers: [UgcGenerationController],
  providers: [UgcGenerationService],
  exports: [UgcGenerationService],
})
export class UgcGenerationModule {}

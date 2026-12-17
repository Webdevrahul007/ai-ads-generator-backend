import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CompetitorAdEntity,
  TrackedCompetitorEntity,
} from '../../database/entities/brand-commerce.entities';
import { CompetitorController } from './competitor.controller';
import { CompetitorService } from './competitor.service';

@Module({
  imports: [TypeOrmModule.forFeature([TrackedCompetitorEntity, CompetitorAdEntity])],
  controllers: [CompetitorController],
  providers: [CompetitorService],
  exports: [CompetitorService],
})
export class CompetitorModule {}

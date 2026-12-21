import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CompetitorAdEntity,
  TrackedCompetitorEntity,
} from '../../database/entities/brand-commerce.entities';
import { CompetitorAnalyzerController } from './competitor-analyzer.controller';
import { CompetitorAnalyzerService } from './competitor-analyzer.service';
import { CompetitorController } from './competitor.controller';
import { CompetitorService } from './competitor.service';

@Module({
  imports: [TypeOrmModule.forFeature([TrackedCompetitorEntity, CompetitorAdEntity])],
  controllers: [CompetitorAnalyzerController, CompetitorController],
  providers: [CompetitorService, CompetitorAnalyzerService],
  exports: [CompetitorService, CompetitorAnalyzerService],
})
export class CompetitorModule {}

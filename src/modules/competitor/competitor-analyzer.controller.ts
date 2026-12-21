import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, OrgRoles } from '../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import { RateLimit } from '../../common/guards/rate-limit.guard';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import { CompetitorAnalyzerService } from './competitor-analyzer.service';
import { AnalyzeCompetitorAdDto } from './dto/competitor-analyzer.dto';

@ApiTags('Competitor Intelligence')
@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces/:orgId/competitors', version: '1' })
@UseGuards(OrgAccessGuard)
export class CompetitorAnalyzerController {
  constructor(private readonly analyzerService: CompetitorAnalyzerService) {}

  @ApiOperation({
    summary: 'Analyze a competitor ad image or video multimodally to auto-extract script, hook, pitch angle, tone, visual style, pacing, CTA, and scene breakdown',
  })
  @OrgRoles('editor')
  @RateLimit({ limit: 10, windowSec: 60, keyPrefix: 'competitors:analyze' })
  @Post('ads/:adId/analyze')
  analyzeAd(
    @Param('orgId') orgId: string,
    @Param('adId') adId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AnalyzeCompetitorAdDto,
  ) {
    return this.analyzerService.analyzeCompetitorAd(orgId, adId, user.id, dto);
  }
}

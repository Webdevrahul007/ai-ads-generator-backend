import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser, OrgRoles } from '../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import { RateLimit } from '../../common/guards/rate-limit.guard';
import type { CompetitorPlatform } from '../../database/entities/brand-commerce.entities';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import {
  CreateCompetitorAdDto,
  CreateCompetitorDto,
  RemixCompetitorAdDto,
  ToggleSavedAdDto,
  UpdateCompetitorAdDto,
} from './dto/competitor.dto';
import { CompetitorService } from './competitor.service';

@ApiTags('Competitor Intelligence')
@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces/:orgId/competitors', version: '1' })
@UseGuards(OrgAccessGuard)
export class CompetitorController {
  constructor(private readonly competitorService: CompetitorService) {}

  @OrgRoles('viewer')
  @Get()
  listCompetitors(@Param('orgId') orgId: string) {
    return this.competitorService.listCompetitors(orgId);
  }

  @OrgRoles('editor')
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'competitors:create' })
  @Post()
  addCompetitor(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCompetitorDto,
  ) {
    return this.competitorService.addCompetitor(orgId, user.id, dto);
  }

  // Static /ads routes MUST precede /:competitorId routes
  @OrgRoles('viewer')
  @Get('ads')
  listAds(
    @Param('orgId') orgId: string,
    @Query('competitorId') competitorId?: string,
    @Query('platform') platform?: CompetitorPlatform,
    @Query('savedOnly') savedOnly?: string,
  ) {
    return this.competitorService.listCompetitorAds(orgId, {
      competitorId,
      platform,
      savedOnly: savedOnly === 'true',
    });
  }

  @ApiOperation({
    summary: 'Save a competitor ad with optional full script, pitch angle, tone, visual style, pacing, and CTA metadata',
  })
  @OrgRoles('editor')
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'competitors:ads:create' })
  @Post('ads')
  createAd(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCompetitorAdDto,
  ) {
    return this.competitorService.createCompetitorAd(orgId, user.id, dto);
  }

  @ApiOperation({
    summary: 'Update a saved competitor ad pitch, script, tone, visual style, pacing, or reference URLs',
  })
  @OrgRoles('editor')
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'competitors:ads:update' })
  @Patch('ads/:adId')
  updateAd(
    @Param('orgId') orgId: string,
    @Param('adId') adId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateCompetitorAdDto,
  ) {
    return this.competitorService.updateCompetitorAd(orgId, adId, user.id, dto);
  }

  @OrgRoles('editor')
  @Patch('ads/:adId/save')
  toggleSavedAd(
    @Param('orgId') orgId: string,
    @Param('adId') adId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ToggleSavedAdDto,
  ) {
    return this.competitorService.toggleSavedAd(orgId, adId, user.id, dto.isSaved);
  }

  @ApiOperation({
    summary:
      'Generate ads matching a competitor ad pitch & style (strategy: same_style or counter) while preserving your own product media by default',
  })
  @OrgRoles('editor')
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'competitors:remix' })
  @Post('ads/:adId/remix')
  remixAd(
    @Param('orgId') orgId: string,
    @Param('adId') adId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RemixCompetitorAdDto,
    @Req() req: Request,
  ) {
    const reqId = typeof req.headers['x-request-id'] === 'string' ? req.headers['x-request-id'] : undefined;
    return this.competitorService.remixCompetitorAd(orgId, adId, user.id, dto, reqId);
  }

  @OrgRoles('admin')
  @Delete('ads/:adId')
  deleteAd(@Param('orgId') orgId: string, @Param('adId') adId: string) {
    return this.competitorService.deleteCompetitorAd(orgId, adId);
  }

  @OrgRoles('editor')
  @RateLimit({ limit: 15, windowSec: 60, keyPrefix: 'competitors:sync' })
  @Post(':competitorId/sync')
  syncCompetitor(
    @Param('orgId') orgId: string,
    @Param('competitorId') competitorId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.competitorService.syncCompetitor(orgId, competitorId, user.id);
  }

  @OrgRoles('admin')
  @Delete(':competitorId')
  deleteCompetitor(
    @Param('orgId') orgId: string,
    @Param('competitorId') competitorId: string,
  ) {
    return this.competitorService.deleteCompetitor(orgId, competitorId);
  }
}

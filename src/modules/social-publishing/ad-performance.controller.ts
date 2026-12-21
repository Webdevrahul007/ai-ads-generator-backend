import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser, OrgRoles } from '../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import { RateLimit } from '../../common/guards/rate-limit.guard';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import { AdPerformanceService } from './ad-performance.service';
import { AutoIterateCampaignDto, RecordAdMetricDto } from './dto/ad-performance.dto';

@ApiTags('Social Publishing & Ads')
@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces/:orgId/ads-upload/campaigns', version: '1' })
@UseGuards(OrgAccessGuard)
export class AdPerformanceController {
  constructor(private readonly performanceService: AdPerformanceService) {}

  // Static route MUST precede /:campaignId routes
  @ApiOperation({
    summary: 'Get workspace-wide ad performance leaderboard, ROAS/CTR totals, winners, and fatigued campaigns',
  })
  @OrgRoles('viewer')
  @Get('performance/summary')
  getWorkspaceSummary(@Param('orgId') orgId: string) {
    return this.performanceService.getWorkspacePerformanceSummary(orgId);
  }

  @ApiOperation({
    summary: 'Record a campaign performance metric snapshot (computes CTR, hook rate, hold rate, ROAS, CPA, and winner/fatigue tag)',
  })
  @OrgRoles('editor')
  @RateLimit({ limit: 60, windowSec: 60, keyPrefix: 'ads:metrics:record' })
  @Post(':campaignId/metrics')
  recordMetric(
    @Param('orgId') orgId: string,
    @Param('campaignId') campaignId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RecordAdMetricDto,
  ) {
    return this.performanceService.recordMetric(orgId, campaignId, user.id, dto);
  }

  @ApiOperation({
    summary: 'Sync latest 7-day campaign insights directly from Meta or TikTok Ads API',
  })
  @OrgRoles('editor')
  @RateLimit({ limit: 15, windowSec: 60, keyPrefix: 'ads:metrics:sync' })
  @Post(':campaignId/metrics/sync')
  syncMetrics(
    @Param('orgId') orgId: string,
    @Param('campaignId') campaignId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.performanceService.syncCampaignMetricsFromPlatform(orgId, campaignId, user.id);
  }

  @ApiOperation({
    summary: 'Get performance history, trend deltas, and auto-iterate recommendation for a campaign',
  })
  @OrgRoles('viewer')
  @Get(':campaignId/metrics')
  getCampaignMetrics(
    @Param('orgId') orgId: string,
    @Param('campaignId') campaignId: string,
  ) {
    return this.performanceService.getCampaignMetrics(orgId, campaignId);
  }

  @ApiOperation({
    summary: 'Auto-iterate a campaign by generating 4 fresh ad variants (same_style for winners, counter for fatigue/underperforming)',
  })
  @OrgRoles('editor')
  @RateLimit({ limit: 10, windowSec: 60, keyPrefix: 'ads:auto-iterate' })
  @Post(':campaignId/auto-iterate')
  autoIterate(
    @Param('orgId') orgId: string,
    @Param('campaignId') campaignId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AutoIterateCampaignDto,
    @Req() req: Request & { id?: string },
  ) {
    const reqId = typeof req.id === 'string' ? req.id : undefined;
    return this.performanceService.autoIterateCampaign(orgId, campaignId, user.id, dto, reqId);
  }
}

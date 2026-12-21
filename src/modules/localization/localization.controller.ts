import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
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
import type { LocalizationJobStatus } from '../../database/entities/localization.entities';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import { LocalizeAdBatchDto } from './dto/localization.dto';
import { LocalizationService } from './localization.service';

@ApiTags('Localization & Dubbing')
@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces/:orgId/studios/localization', version: '1' })
@UseGuards(OrgAccessGuard)
export class LocalizationController {
  constructor(private readonly localizationService: LocalizationService) {}

  @ApiOperation({
    summary: 'Transcreate ad script/hook/CTA/price into up to 12 markets in one batch, with optional HeyGen lip-sync dubbing and localized UGC jobs',
  })
  @OrgRoles('editor')
  @RateLimit({ limit: 10, windowSec: 60, keyPrefix: 'localization:batch' })
  @Post('localize-batch')
  localizeBatch(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: LocalizeAdBatchDto,
    @Req() req: Request & { id?: string },
  ) {
    const reqId = typeof req.id === 'string' ? req.id : undefined;
    return this.localizationService.localizeBatch(orgId, user.id, dto, reqId);
  }

  @ApiOperation({
    summary: 'List localization and lip-sync dubbing jobs for this workspace',
  })
  @OrgRoles('viewer')
  @Get('jobs')
  listJobs(
    @Param('orgId') orgId: string,
    @Query('batchId') batchId?: string,
    @Query('status') status?: LocalizationJobStatus,
    @Query('locale') locale?: string,
  ) {
    return this.localizationService.listJobs(orgId, { batchId, status, locale });
  }

  @ApiOperation({
    summary: 'Get a single localization job by ID',
  })
  @OrgRoles('viewer')
  @Get('jobs/:jobId')
  getJob(@Param('orgId') orgId: string, @Param('jobId') jobId: string) {
    return this.localizationService.getJob(orgId, jobId);
  }

  @ApiOperation({
    summary: 'Poll HeyGen lip-sync dubbing status for a processing localization job',
  })
  @OrgRoles('editor')
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'localization:refresh' })
  @Post('jobs/:jobId/refresh')
  refreshJob(
    @Param('orgId') orgId: string,
    @Param('jobId') jobId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { id?: string },
  ) {
    const reqId = typeof req.id === 'string' ? req.id : undefined;
    return this.localizationService.refreshJobStatus(orgId, jobId, user.id, reqId);
  }

  @ApiOperation({
    summary: 'Soft-delete a localization job',
  })
  @OrgRoles('editor')
  @Delete('jobs/:jobId')
  deleteJob(@Param('orgId') orgId: string, @Param('jobId') jobId: string) {
    return this.localizationService.deleteJob(orgId, jobId);
  }
}

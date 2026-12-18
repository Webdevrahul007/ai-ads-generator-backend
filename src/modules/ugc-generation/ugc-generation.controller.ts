import { Body, Controller, Delete, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser, OrgRoles } from '../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import { RateLimit } from '../../common/guards/rate-limit.guard';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import { GenerateUgcDto } from './dto/ugc-generation.dto';
import { UgcGenerationService } from './ugc-generation.service';

@ApiTags('UGC Studio')
@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces/:orgId/studios/ugc', version: '1' })
@UseGuards(OrgAccessGuard)
export class UgcGenerationController {
  constructor(private readonly ugcService: UgcGenerationService) {}

  @OrgRoles('editor')
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'studio:ugc:generate' })
  @Post('generate')
  generate(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateUgcDto,
    @Req() req: Request,
  ) {
    const reqId = typeof req.headers['x-request-id'] === 'string' ? req.headers['x-request-id'] : undefined;
    return this.ugcService.enqueueGeneration(orgId, user.id, dto, reqId);
  }

  @OrgRoles('viewer')
  @Get('jobs')
  listJobs(@Param('orgId') orgId: string, @Query('projectId') projectId?: string) {
    return this.ugcService.listJobs(orgId, projectId);
  }

  @OrgRoles('viewer')
  @Get('jobs/:ugcJobId')
  getJob(@Param('orgId') orgId: string, @Param('ugcJobId') ugcJobId: string) {
    return this.ugcService.getJob(orgId, ugcJobId);
  }

  @OrgRoles('admin')
  @Delete('jobs/:ugcJobId')
  deleteJob(@Param('orgId') orgId: string, @Param('ugcJobId') ugcJobId: string) {
    return this.ugcService.deleteJob(orgId, ugcJobId);
  }
}

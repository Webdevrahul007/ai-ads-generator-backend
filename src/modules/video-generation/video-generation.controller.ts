import { Body, Controller, Delete, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser, OrgRoles } from '../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import { RateLimit } from '../../common/guards/rate-limit.guard';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import { GenerateVideoDto } from './dto/video-generation.dto';
import { VideoGenerationService } from './video-generation.service';

@ApiTags('Video Studio')
@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces/:orgId/studios/video', version: '1' })
@UseGuards(OrgAccessGuard)
export class VideoGenerationController {
  constructor(private readonly videoService: VideoGenerationService) {}

  @OrgRoles('editor')
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'studio:video:generate' })
  @Post('generate')
  generate(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateVideoDto,
    @Req() req: Request,
  ) {
    const reqId = typeof req.headers['x-request-id'] === 'string' ? req.headers['x-request-id'] : undefined;
    return this.videoService.enqueueGeneration(orgId, user.id, dto, reqId);
  }

  @OrgRoles('viewer')
  @Get('videos')
  listVideos(@Param('orgId') orgId: string, @Query('projectId') projectId?: string) {
    return this.videoService.listVideos(orgId, projectId);
  }

  @OrgRoles('viewer')
  @Get('videos/:videoId')
  getVideo(@Param('orgId') orgId: string, @Param('videoId') videoId: string) {
    return this.videoService.getVideo(orgId, videoId);
  }

  @OrgRoles('admin')
  @Delete('videos/:videoId')
  deleteVideo(@Param('orgId') orgId: string, @Param('videoId') videoId: string) {
    return this.videoService.deleteVideo(orgId, videoId);
  }
}

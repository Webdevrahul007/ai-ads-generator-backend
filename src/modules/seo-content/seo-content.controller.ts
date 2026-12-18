import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, OrgRoles } from '../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import { RateLimit } from '../../common/guards/rate-limit.guard';
import type { SeoPostStatus } from '../../database/entities/media-generation.entities';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import { GenerateSeoPostDto, UpdateSeoPostDto } from './dto/seo-content.dto';
import { SeoContentService } from './seo-content.service';

@ApiTags('SEO Content')
@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces/:orgId/seo-posts', version: '1' })
@UseGuards(OrgAccessGuard)
export class SeoContentController {
  constructor(private readonly seoService: SeoContentService) {}

  @OrgRoles('editor')
  @RateLimit({ limit: 25, windowSec: 60, keyPrefix: 'seo:generate' })
  @Post('generate')
  generatePost(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateSeoPostDto,
  ) {
    return this.seoService.generatePost(orgId, user.id, dto);
  }

  @OrgRoles('viewer')
  @Get()
  listPosts(
    @Param('orgId') orgId: string,
    @Query('status') status?: SeoPostStatus,
    @Query('keyword') keyword?: string,
  ) {
    return this.seoService.listPosts(orgId, { status, keyword });
  }

  @OrgRoles('viewer')
  @Get(':postId')
  getPost(@Param('orgId') orgId: string, @Param('postId') postId: string) {
    return this.seoService.getPost(orgId, postId);
  }

  @OrgRoles('editor')
  @Patch(':postId')
  updatePost(
    @Param('orgId') orgId: string,
    @Param('postId') postId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateSeoPostDto,
  ) {
    return this.seoService.updatePost(orgId, postId, user.id, dto);
  }

  @OrgRoles('admin')
  @Delete(':postId')
  deletePost(@Param('orgId') orgId: string, @Param('postId') postId: string) {
    return this.seoService.deletePost(orgId, postId);
  }
}

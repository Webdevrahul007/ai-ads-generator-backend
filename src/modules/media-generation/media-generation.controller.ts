import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser, OrgRoles, Public } from '../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import { RateLimit, RateLimitGuard } from '../../common/guards/rate-limit.guard';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import {
  CreateLibraryItemDto,
  CreatePublicShareDto,
  GenerateAdsFromProductUrlDto,
  OrchestrateFourVariantsDto,
  PresignAssetUploadDto,
  SubmitShotstackRenderDto,
  UpdateLibraryItemDto,
  VerifyPublicShareDto,
} from './dto/media-generation.dto';
import { LibrarySharesService } from './library-shares.service';
import { MediaGenerationService } from './media-generation.service';

@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces/:orgId', version: '1' })
@UseGuards(OrgAccessGuard)
export class MediaGenerationController {
  constructor(
    private readonly mediaService: MediaGenerationService,
    private readonly libraryShares: LibrarySharesService,
  ) {}

  // --- 4-Variant Agent Orchestration & Unified Jobs ---

  @ApiTags('Studios & Media Library')
  @ApiOperation({
    summary: 'Import a product from URL and generate Image, Video, UGC, and/or Render ad variants in one step',
  })
  @OrgRoles('editor')
  @RateLimit({ limit: 10, windowSec: 60, keyPrefix: 'studio:from-product-url' })
  @Post('generation-jobs/from-product-url')
  generateAdsFromProductUrl(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateAdsFromProductUrlDto,
    @Req() req: Request,
  ) {
    const reqId = typeof req.headers['x-request-id'] === 'string' ? req.headers['x-request-id'] : undefined;
    return this.mediaService.generateAdsFromProductUrl(orgId, user.id, dto, reqId);
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('editor')
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'studio:orchestrate' })
  @Post('generation-jobs/orchestrate-4-variants')
  orchestrateFourVariants(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: OrchestrateFourVariantsDto,
    @Req() req: Request,
  ) {
    const reqId = typeof req.headers['x-request-id'] === 'string' ? req.headers['x-request-id'] : undefined;
    return this.mediaService.orchestrateFourVariants(orgId, user.id, dto, reqId);
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('editor')
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'studio:shotstack:render' })
  @Post('studios/shotstack/render')
  submitShotstackRender(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SubmitShotstackRenderDto,
    @Req() req: Request,
  ) {
    const reqId = typeof req.headers['x-request-id'] === 'string' ? req.headers['x-request-id'] : undefined;
    return this.mediaService.submitShotstackRender(orgId, user.id, dto, reqId);
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('viewer')
  @Get('generation-jobs')
  listGenerationJobs(@Param('orgId') orgId: string, @Query('jobType') jobType?: string) {
    return this.mediaService.listGenerationJobs(orgId, jobType);
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('viewer')
  @Get('generation-jobs/:jobId')
  getGenerationJobDetail(@Param('orgId') orgId: string, @Param('jobId') jobId: string) {
    return this.mediaService.getGenerationJobDetail(orgId, jobId);
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('editor')
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'studio:job:cancel' })
  @Post('generation-jobs/:jobId/cancel')
  cancelGenerationJob(
    @Param('orgId') orgId: string,
    @Param('jobId') jobId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.mediaService.cancelGenerationJob(orgId, jobId, user.id);
  }

  // --- Assets ---

  @ApiTags('Studios & Media Library')
  @OrgRoles('editor')
  @RateLimit({ limit: 40, windowSec: 60, keyPrefix: 'assets:presign' })
  @Post('assets/presign')
  presignAssetUpload(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: PresignAssetUploadDto,
  ) {
    return this.mediaService.presignAndRegisterAsset(orgId, user.id, dto);
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('editor')
  @RateLimit({ limit: 40, windowSec: 60, keyPrefix: 'assets:confirm' })
  @Post('assets/:assetId/confirm')
  confirmAssetUpload(
    @Param('orgId') orgId: string,
    @Param('assetId') assetId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.mediaService.confirmAssetUpload(orgId, assetId, user.id);
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('viewer')
  @RateLimit({ limit: 60, windowSec: 60, keyPrefix: 'assets:download' })
  @Get('assets/:assetId/download')
  getAssetDownloadUrl(@Param('orgId') orgId: string, @Param('assetId') assetId: string) {
    return this.mediaService.getAssetDownloadUrl(orgId, assetId);
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('viewer')
  @Get('assets')
  listAssets(@Param('orgId') orgId: string, @Query('assetType') assetType?: string) {
    return this.mediaService.listAssets(orgId, assetType);
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('admin')
  @Delete('assets/:assetId')
  deleteAsset(@Param('orgId') orgId: string, @Param('assetId') assetId: string) {
    return this.mediaService.deleteAsset(orgId, assetId);
  }

  // --- Creative Library ---

  @ApiTags('Studios & Media Library')
  @OrgRoles('viewer')
  @Get('library')
  listLibraryItems(
    @Param('orgId') orgId: string,
    @Query('itemType') itemType?: string,
    @Query('status') status?: string,
    @Query('favoritesOnly') favoritesOnly?: string,
    @Query('projectId') projectId?: string,
  ) {
    return this.libraryShares.listLibraryItems(orgId, {
      itemType,
      status,
      favoritesOnly: favoritesOnly === 'true',
      projectId,
    });
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('editor')
  @Post('library')
  createLibraryItem(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateLibraryItemDto,
  ) {
    return this.libraryShares.createLibraryItem(orgId, user.id, dto);
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('viewer')
  @Get('library/:itemId')
  getLibraryItem(@Param('orgId') orgId: string, @Param('itemId') itemId: string) {
    return this.libraryShares.getLibraryItem(orgId, itemId);
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('editor')
  @Patch('library/:itemId')
  updateLibraryItem(
    @Param('orgId') orgId: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateLibraryItemDto,
  ) {
    return this.libraryShares.updateLibraryItem(orgId, itemId, user.id, dto);
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('editor')
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'library:duplicate' })
  @Post('library/:itemId/duplicate')
  duplicateLibraryItem(
    @Param('orgId') orgId: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.libraryShares.duplicateLibraryItem(orgId, itemId, user.id);
  }

  @ApiTags('Studios & Media Library')
  @OrgRoles('admin')
  @Delete('library/:itemId')
  deleteLibraryItem(@Param('orgId') orgId: string, @Param('itemId') itemId: string) {
    return this.libraryShares.deleteLibraryItem(orgId, itemId);
  }

  // --- Workspace Share Management ---

  @ApiTags('Shares')
  @OrgRoles('viewer')
  @Get('shares')
  listShares(@Param('orgId') orgId: string) {
    return this.libraryShares.listShares(orgId);
  }

  @ApiTags('Shares')
  @OrgRoles('editor')
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'shares:create' })
  @Post('shares')
  createShare(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePublicShareDto,
  ) {
    return this.libraryShares.createShare(orgId, user.id, dto);
  }

  @ApiTags('Shares')
  @OrgRoles('admin')
  @Delete('shares/:shareId')
  revokeShare(@Param('orgId') orgId: string, @Param('shareId') shareId: string) {
    return this.libraryShares.revokeShare(orgId, shareId);
  }
}

@ApiTags('Shares')
@Controller({ path: 'shares', version: '1' })
@UseGuards(RateLimitGuard)
export class PublicSharesViewerController {
  constructor(private readonly libraryShares: LibrarySharesService) {}

  @Public()
  @RateLimit({ limit: 60, windowSec: 60, keyPrefix: 'shares:view', scope: 'ip' })
  @ApiHeader({ name: 'x-share-password', required: false, description: 'Optional share password' })
  @Get(':shareSlug')
  viewShare(
    @Param('shareSlug') shareSlug: string,
    @Headers('x-share-password') sharePassword?: string,
  ) {
    return this.libraryShares.viewPublicShare(shareSlug, sharePassword);
  }

  @Public()
  @RateLimit({ limit: 10, windowSec: 60, keyPrefix: 'shares:verify', scope: 'ip', failClosed: true })
  @Post(':shareSlug/verify')
  verifyProtectedShare(
    @Param('shareSlug') shareSlug: string,
    @Body() dto: VerifyPublicShareDto,
  ) {
    return this.libraryShares.viewPublicShare(shareSlug, dto.password);
  }
}

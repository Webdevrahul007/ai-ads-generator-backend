import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { CurrentUser, OrgRoles, Public } from '../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import { RateLimit } from '../../common/guards/rate-limit.guard';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import {
  CreateAdCampaignDto,
  ManualSocialConnectDto,
  StartSocialOAuthDto,
  UpdateAdCampaignDto,
  UpdateCampaignStatusDto,
} from './dto/social-publishing.dto';
import {
  buildOAuthNonceCookieHeader,
  clearOAuthNonceCookieHeader,
  OAUTH_NONCE_COOKIE_NAME,
  parseCookieValue,
  renderOAuthCallbackHtml,
} from './social-oauth-state.util';
import { SocialPublishingService } from './social-publishing.service';

@ApiTags('Social Publishing & Ads')
@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces/:orgId/social-accounts', version: '1' })
@UseGuards(OrgAccessGuard)
export class WorkspaceSocialAccountsController {
  constructor(private readonly socialService: SocialPublishingService) {}

  @OrgRoles('viewer')
  @Get()
  listAccounts(@Param('orgId') orgId: string) {
    return this.socialService.listAccounts(orgId);
  }

  @OrgRoles('editor')
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'social:oauth:start' })
  @Post('oauth/start')
  startOAuth(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: StartSocialOAuthDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = this.socialService.startOAuthConnection(orgId, user.id, dto);
    res.setHeader('Set-Cookie', buildOAuthNonceCookieHeader(result.nonce, result.expiresInSec));
    return {
      url: result.authorizeUrl,
      platform: result.platform,
      redirectUri: result.redirectUri,
      expiresInSec: result.expiresInSec,
    };
  }

  @OrgRoles('editor')
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'social:connect' })
  @Post('connect')
  connectManual(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ManualSocialConnectDto,
  ) {
    return this.socialService.connectManualAccount(orgId, user.id, dto);
  }

  @OrgRoles('admin')
  @Delete(':accountId')
  disconnectAccount(@Param('orgId') orgId: string, @Param('accountId') accountId: string) {
    return this.socialService.disconnectAccount(orgId, accountId);
  }
}

@ApiTags('Social Publishing & Ads')
@Controller({ path: 'social-accounts', version: '1' })
export class SocialOAuthCallbackController {
  constructor(private readonly socialService: SocialPublishingService) {}

  @Public()
  @RateLimit({ limit: 40, windowSec: 60, keyPrefix: 'social:oauth:callback', scope: 'ip' })
  @Get('oauth/callback')
  @HttpCode(200)
  handleCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    return this.processCallback(code, state, error, req, res);
  }

  @Public()
  @RateLimit({ limit: 40, windowSec: 60, keyPrefix: 'social:oauth:callback', scope: 'ip' })
  @Get('oauth/callback/')
  @HttpCode(200)
  handleCallbackTrailingSlash(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    return this.processCallback(code, state, error, req, res);
  }

  private async processCallback(
    code: string | undefined,
    state: string | undefined,
    error: string | undefined,
    req: Request,
    res: Response,
  ): Promise<void> {
    const cookieNonce = parseCookieValue(req.headers.cookie, OAUTH_NONCE_COOKIE_NAME);
    const result = await this.socialService.completeOAuthCallback({
      code,
      state,
      cookieNonce,
      error,
    });

    const rendered = renderOAuthCallbackHtml({
      ok: result.ok,
      platform: result.platform,
      accountName: result.account?.accountName,
      error: result.error,
    });

    res.setHeader('Set-Cookie', clearOAuthNonceCookieHeader());
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader(
      'Content-Security-Policy',
      `default-src 'self'; script-src 'sha256-${rendered.scriptSha256}'; style-src 'unsafe-inline'`,
    );
    res.status(result.ok ? 200 : 400).send(rendered.html);
  }
}

@ApiTags('Social Publishing & Ads')
@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces/:orgId/ads-upload/campaigns', version: '1' })
@UseGuards(OrgAccessGuard)
export class AdsUploadController {
  constructor(private readonly socialService: SocialPublishingService) {}

  @OrgRoles('viewer')
  @Get()
  listCampaigns(
    @Param('orgId') orgId: string,
    @Query('status') status?: string,
    @Query('projectId') projectId?: string,
  ) {
    return this.socialService.listCampaigns(orgId, { status, projectId });
  }

  @OrgRoles('editor')
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'ads:create' })
  @Post()
  createCampaign(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAdCampaignDto,
  ) {
    return this.socialService.createCampaign(orgId, user.id, dto);
  }

  @OrgRoles('viewer')
  @Get(':campaignId')
  getCampaign(@Param('orgId') orgId: string, @Param('campaignId') campaignId: string) {
    return this.socialService.getCampaign(orgId, campaignId);
  }

  @OrgRoles('editor')
  @Patch(':campaignId')
  updateCampaign(
    @Param('orgId') orgId: string,
    @Param('campaignId') campaignId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAdCampaignDto,
  ) {
    return this.socialService.updateCampaign(orgId, campaignId, user.id, dto);
  }

  @OrgRoles('editor')
  @RateLimit({ limit: 15, windowSec: 60, keyPrefix: 'ads:publish' })
  @Post(':campaignId/publish')
  publishCampaign(
    @Param('orgId') orgId: string,
    @Param('campaignId') campaignId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.socialService.publishCampaign(orgId, campaignId, user.id);
  }

  @OrgRoles('editor')
  @Patch(':campaignId/status')
  updateCampaignStatus(
    @Param('orgId') orgId: string,
    @Param('campaignId') campaignId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateCampaignStatusDto,
  ) {
    return this.socialService.updateCampaignStatus(orgId, campaignId, user.id, dto.status);
  }

  @OrgRoles('admin')
  @Delete(':campaignId')
  deleteCampaign(@Param('orgId') orgId: string, @Param('campaignId') campaignId: string) {
    return this.socialService.deleteCampaign(orgId, campaignId);
  }
}

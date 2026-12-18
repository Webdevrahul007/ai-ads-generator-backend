import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { decryptSecret, encryptSecret } from '../../common/security/crypto.util';
import { safeFetch } from '../../common/security/ssrf.util';
import type {
  AppConfig,
  AuthConfig,
  SocialOAuthConfig,
} from '../../config/configuration';
import { ProjectEntity } from '../../database/entities/identity.entities';
import { LibraryItemEntity } from '../../database/entities/media-generation.entities';
import {
  AdCampaignEntity,
  SocialAccountEntity,
  type SocialPlatform,
} from '../../database/entities/social-ads.entities';
import { RealtimeBusService } from '../realtime/realtime-bus.service';
import type {
  CreateAdCampaignDto,
  ManualSocialConnectDto,
  StartSocialOAuthDto,
  UpdateAdCampaignDto,
} from './dto/social-publishing.dto';
import {
  consumePendingSocialOAuthState,
  createPendingSocialOAuthState,
  createPkcePair,
} from './social-oauth-state.util';

export interface SafeSocialAccountDto {
  id: string;
  organizationId: string;
  platform: SocialPlatform;
  accountName: string;
  handleOrSummary: string;
  externalAccountId: string | null;
  channelSpec: string;
  isConnected: boolean;
  tokenExpiresAt: Date | null;
  scopesJson: string[] | null;
  hasToken: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface PlatformOAuthDescriptor {
  authorizeUrl: string;
  tokenUrl: string;
  scopes: string[];
  channelSpec: string;
  clientId: string;
  clientSecret: string;
  clientIdParam: string;
  envHelp: string;
}

@Injectable()
export class SocialPublishingService {
  private readonly appConfig: AppConfig;
  private readonly authConfig: AuthConfig;
  private readonly socialOAuth: SocialOAuthConfig;

  constructor(
    @InjectRepository(SocialAccountEntity)
    private readonly accountRepo: Repository<SocialAccountEntity>,
    @InjectRepository(AdCampaignEntity)
    private readonly campaignRepo: Repository<AdCampaignEntity>,
    @InjectRepository(LibraryItemEntity)
    private readonly libraryRepo: Repository<LibraryItemEntity>,
    @InjectRepository(ProjectEntity)
    private readonly projectRepo: Repository<ProjectEntity>,
    private readonly realtimeBus: RealtimeBusService,
    private readonly logger: PinoLogger,
    configService: ConfigService,
  ) {
    this.logger.setContext(SocialPublishingService.name);
    this.appConfig = configService.getOrThrow<AppConfig>('app');
    this.authConfig = configService.getOrThrow<AuthConfig>('auth');
    this.socialOAuth = configService.getOrThrow<SocialOAuthConfig>('socialOAuth');
  }

  getCallbackUrl(): string {
    return `${this.appConfig.appUrl.replace(/\/+$/, '')}/v1/social-accounts/oauth/callback`;
  }

  toSafeAccount(account: SocialAccountEntity): SafeSocialAccountDto {
    return {
      id: account.id,
      organizationId: account.organizationId,
      platform: account.platform,
      accountName: account.accountName,
      handleOrSummary: account.handleOrSummary,
      externalAccountId: account.externalAccountId,
      channelSpec: account.channelSpec,
      isConnected: account.isConnected,
      tokenExpiresAt: account.tokenExpiresAt,
      scopesJson: account.scopesJson,
      hasToken: Boolean(account.accessTokenEnc),
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }

  async listAccounts(organizationId: string): Promise<SafeSocialAccountDto[]> {
    const accounts = await this.accountRepo.find({
      where: { organizationId },
      order: { updatedAt: 'DESC' },
    });
    return accounts.map((a) => this.toSafeAccount(a));
  }

  startOAuthConnection(
    organizationId: string,
    userId: string,
    dto: StartSocialOAuthDto,
  ): { authorizeUrl: string; platform: SocialPlatform; nonce: string; expiresInSec: number; redirectUri: string } {
    const descriptor = this.getOAuthDescriptor(dto.platform);
    if (!descriptor.clientId || !descriptor.clientSecret) {
      throw new BadRequestException(
        `OAuth credentials for "${dto.platform}" are not configured. Set ${descriptor.envHelp} in environment configuration.`,
      );
    }

    const { codeVerifier, codeChallenge } = createPkcePair();
    const { state, nonce, expiresInSec } = createPendingSocialOAuthState({
      organizationId,
      userId,
      platform: dto.platform,
      codeVerifier,
    });

    const redirectUri = this.getCallbackUrl();
    const url = new URL(descriptor.authorizeUrl);
    url.searchParams.set(descriptor.clientIdParam, descriptor.clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', descriptor.scopes.join(dto.platform === 'tiktok' ? ',' : ' '));
    url.searchParams.set('state', state);

    if (dto.platform === 'youtube') {
      url.searchParams.set('access_type', 'offline');
      url.searchParams.set('prompt', 'consent');
      url.searchParams.set('code_challenge', codeChallenge);
      url.searchParams.set('code_challenge_method', 'S256');
    }

    return {
      authorizeUrl: url.toString(),
      platform: dto.platform,
      nonce,
      expiresInSec,
      redirectUri,
    };
  }

  async completeOAuthCallback(params: {
    code?: string;
    state?: string;
    cookieNonce?: string;
    error?: string;
    tokenEndpointOverride?: string;
  }): Promise<{
    ok: boolean;
    platform?: SocialPlatform;
    account?: SafeSocialAccountDto;
    error?: string;
  }> {
    if (params.error) {
      consumePendingSocialOAuthState(params.state, params.cookieNonce);
      return { ok: false, error: `Provider declined authorization: ${params.error}` };
    }

    const pending = consumePendingSocialOAuthState(params.state, params.cookieNonce);
    if (!pending) {
      return { ok: false, error: 'Invalid or expired OAuth state/session verification.' };
    }

    if (!params.code) {
      return { ok: false, platform: pending.platform, error: 'Missing authorization code.' };
    }

    const descriptor = this.getOAuthDescriptor(pending.platform);
    const useTestOverride =
      process.env.NODE_ENV === 'test' && Boolean(params.tokenEndpointOverride);
    const tokenUrl = useTestOverride ? params.tokenEndpointOverride! : descriptor.tokenUrl;
    const redirectUri = this.getCallbackUrl();

    const bodyParams = new URLSearchParams();
    bodyParams.set('grant_type', 'authorization_code');
    bodyParams.set('code', params.code);
    bodyParams.set('redirect_uri', redirectUri);
    if (pending.platform === 'tiktok') {
      bodyParams.set('client_key', descriptor.clientId);
    } else {
      bodyParams.set('client_id', descriptor.clientId);
    }
    bodyParams.set('client_secret', descriptor.clientSecret);
    if (pending.platform === 'youtube') {
      bodyParams.set('code_verifier', pending.codeVerifier);
    }

    try {
      let tokenRes: Response;
      if (useTestOverride) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12_000);
        try {
          tokenRes = await fetch(tokenUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              Accept: 'application/json',
            },
            body: bodyParams.toString(),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }
      } else {
        tokenRes = await safeFetch(tokenUrl, {
          httpsOnly: true,
          timeoutMs: 12_000,
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
          },
          body: bodyParams.toString(),
        });
      }

      if (!tokenRes.ok) {
        return {
          ok: false,
          platform: pending.platform,
          error: `Token exchange failed with HTTP ${tokenRes.status}.`,
        };
      }

      const tokenData = (await tokenRes.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        scope?: string;
        open_id?: string;
        account_name?: string;
        account_id?: string;
      };

      if (!tokenData.access_token) {
        return {
          ok: false,
          platform: pending.platform,
          error: 'OAuth token response did not contain an access token.',
        };
      }

      const expiresAt = tokenData.expires_in
        ? new Date(Date.now() + Number(tokenData.expires_in) * 1000)
        : new Date(Date.now() + 60 * 24 * 3600 * 1000);

      const saved = await this.upsertAccountRecord({
        organizationId: pending.organizationId,
        userId: pending.userId,
        platform: pending.platform,
        accountName:
          tokenData.account_name || `${pending.platform.toUpperCase()} Ad Account`,
        handleOrSummary: tokenData.open_id || tokenData.account_id || `${pending.platform}-oauth`,
        externalAccountId: tokenData.account_id || tokenData.open_id || null,
        channelSpec: descriptor.channelSpec,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        tokenExpiresAt: expiresAt,
        scopes: tokenData.scope ? tokenData.scope.split(/[\s,]+/).filter(Boolean) : descriptor.scopes,
      });

      return {
        ok: true,
        platform: pending.platform,
        account: this.toSafeAccount(saved),
      };
    } catch (err) {
      this.logger.warn({ err, platform: pending.platform }, 'OAuth token exchange error');
      return {
        ok: false,
        platform: pending.platform,
        error: 'Unable to exchange OAuth authorization code.',
      };
    }
  }

  async connectManualAccount(
    organizationId: string,
    userId: string,
    dto: ManualSocialConnectDto,
  ): Promise<SafeSocialAccountDto> {
    const descriptor = this.getOAuthDescriptor(dto.platform);
    const saved = await this.upsertAccountRecord({
      organizationId,
      userId,
      platform: dto.platform,
      accountName: dto.accountName.trim(),
      handleOrSummary: dto.handleOrSummary.trim(),
      externalAccountId: dto.externalAccountId?.trim() ?? null,
      channelSpec: dto.channelSpec?.trim() || descriptor.channelSpec,
      accessToken: dto.accessToken,
      scopes: descriptor.scopes,
    });
    return this.toSafeAccount(saved);
  }

  async disconnectAccount(organizationId: string, accountId: string): Promise<{ success: true }> {
    const account = await this.accountRepo.findOne({ where: { id: accountId, organizationId } });
    if (!account) {
      throw new NotFoundException('Social account not found.');
    }
    account.isConnected = false;
    account.accessTokenEnc = null;
    account.refreshTokenEnc = null;
    await this.accountRepo.save(account);
    await this.accountRepo.softRemove(account);
    return { success: true };
  }

  // --- Ads Upload & Campaign Publishing ---

  async listCampaigns(
    organizationId: string,
    filters?: { status?: string; projectId?: string },
  ): Promise<AdCampaignEntity[]> {
    const qb = this.campaignRepo
      .createQueryBuilder('camp')
      .where('camp.organization_id = :orgId', { orgId: organizationId })
      .andWhere('camp.deleted_at IS NULL');

    if (filters?.status) {
      qb.andWhere('camp.status = :status', { status: filters.status });
    }
    if (filters?.projectId) {
      qb.andWhere('camp.project_id = :projectId', { projectId: filters.projectId });
    }

    return qb.orderBy('camp.created_at', 'DESC').take(100).getMany();
  }

  async getCampaign(organizationId: string, campaignId: string): Promise<AdCampaignEntity> {
    const campaign = await this.campaignRepo.findOne({
      where: { id: campaignId, organizationId },
    });
    if (!campaign) {
      throw new NotFoundException('Ad campaign not found.');
    }
    return campaign;
  }

  async createCampaign(
    organizationId: string,
    userId: string,
    dto: CreateAdCampaignDto,
  ): Promise<AdCampaignEntity> {
    await this.assertReferencedResources(
      organizationId,
      dto.socialAccountId,
      dto.libraryItemId,
      dto.projectId,
    );

    const entity = this.campaignRepo.create({
      organizationId,
      projectId: dto.projectId ?? null,
      socialAccountId: dto.socialAccountId ?? null,
      libraryItemId: dto.libraryItemId ?? null,
      createdByUserId: userId,
      campaignName: dto.campaignName.trim(),
      objective: dto.objective ?? 'conversions',
      dailyBudgetCents: dto.dailyBudgetCents ?? 5000,
      currency: (dto.currency || 'USD').toUpperCase(),
      targetingJson: dto.targetingJson ?? null,
      creativeConfigJson: dto.creativeConfigJson ?? null,
      status: 'draft',
      createdBy: userId,
      updatedBy: userId,
    });

    return this.campaignRepo.save(entity);
  }

  async updateCampaign(
    organizationId: string,
    campaignId: string,
    userId: string,
    dto: UpdateAdCampaignDto,
  ): Promise<AdCampaignEntity> {
    const campaign = await this.getCampaign(organizationId, campaignId);
    await this.assertReferencedResources(organizationId, dto.socialAccountId, dto.libraryItemId);

    if (dto.campaignName !== undefined) campaign.campaignName = dto.campaignName.trim();
    if (dto.socialAccountId !== undefined) campaign.socialAccountId = dto.socialAccountId;
    if (dto.libraryItemId !== undefined) campaign.libraryItemId = dto.libraryItemId;
    if (dto.objective !== undefined) campaign.objective = dto.objective;
    if (dto.dailyBudgetCents !== undefined) campaign.dailyBudgetCents = dto.dailyBudgetCents;
    if (dto.targetingJson !== undefined) campaign.targetingJson = dto.targetingJson;
    if (dto.creativeConfigJson !== undefined) campaign.creativeConfigJson = dto.creativeConfigJson;

    campaign.updatedBy = userId;
    return this.campaignRepo.save(campaign);
  }

  async publishCampaign(
    organizationId: string,
    campaignId: string,
    userId: string,
  ): Promise<AdCampaignEntity> {
    const campaign = await this.getCampaign(organizationId, campaignId);
    if (!campaign.socialAccountId) {
      throw new BadRequestException('Link a connected social account before publishing an ad campaign.');
    }

    const account = await this.accountRepo.findOne({
      where: { id: campaign.socialAccountId, organizationId },
    });
    if (!account || !account.isConnected) {
      throw new BadRequestException('Linked social ad account is disconnected or unavailable.');
    }

    if (campaign.libraryItemId) {
      const lib = await this.libraryRepo.findOne({
        where: { id: campaign.libraryItemId, organizationId },
      });
      if (!lib) {
        throw new NotFoundException('Referenced creative library item not found.');
      }
      if (lib.status !== 'Exported') {
        lib.status = 'Exported';
        lib.updatedBy = userId;
        await this.libraryRepo.save(lib);
      }
    }

    campaign.status = 'publishing';
    campaign.errorMessage = null;
    campaign.updatedBy = userId;
    await this.campaignRepo.save(campaign);

    await this.realtimeBus.publish({
      event: 'job.progress',
      organizationId,
      libraryItemId: campaign.libraryItemId ?? undefined,
      status: 'processing',
      progressPct: 40,
      currentStage: 'publishing_ad_campaign',
      payload: { campaignId: campaign.id, platform: account.platform },
    });

    // Verify encrypted OAuth token decrypts cleanly when present
    if (account.accessTokenEnc) {
      decryptSecret(account.accessTokenEnc, this.authConfig.tokenEncryptionKey);
    }

    const externalId = `cmp_${account.platform}_${uuidv4().slice(0, 12)}`;
    campaign.externalCampaignId = externalId;
    campaign.status = 'active';
    campaign.publishedAt = new Date();
    campaign.updatedBy = userId;

    const saved = await this.campaignRepo.save(campaign);

    await this.realtimeBus.publish({
      event: 'job.progress',
      organizationId,
      libraryItemId: campaign.libraryItemId ?? undefined,
      status: 'completed',
      progressPct: 100,
      currentStage: 'campaign_published',
      payload: {
        campaignId: saved.id,
        externalCampaignId: externalId,
        platform: account.platform,
      },
    });

    return saved;
  }

  async updateCampaignStatus(
    organizationId: string,
    campaignId: string,
    userId: string,
    status: 'active' | 'paused',
  ): Promise<AdCampaignEntity> {
    const campaign = await this.getCampaign(organizationId, campaignId);
    if (campaign.status === 'draft') {
      throw new BadRequestException('Publish a draft campaign before pausing or resuming it.');
    }
    campaign.status = status;
    campaign.updatedBy = userId;
    return this.campaignRepo.save(campaign);
  }

  async deleteCampaign(organizationId: string, campaignId: string): Promise<{ success: true }> {
    const campaign = await this.getCampaign(organizationId, campaignId);
    await this.campaignRepo.softRemove(campaign);
    return { success: true };
  }

  private async upsertAccountRecord(params: {
    organizationId: string;
    userId: string;
    platform: SocialPlatform;
    accountName: string;
    handleOrSummary: string;
    externalAccountId: string | null;
    channelSpec: string;
    accessToken?: string;
    refreshToken?: string;
    tokenExpiresAt?: Date;
    scopes: string[];
  }): Promise<SocialAccountEntity> {
    const existing = await this.accountRepo.findOne({
      where: { organizationId: params.organizationId, platform: params.platform },
      withDeleted: true,
    });

    const accessTokenEnc = params.accessToken
      ? encryptSecret(params.accessToken, this.authConfig.tokenEncryptionKey)
      : existing?.accessTokenEnc ?? null;

    const refreshTokenEnc = params.refreshToken
      ? encryptSecret(params.refreshToken, this.authConfig.tokenEncryptionKey)
      : existing?.refreshTokenEnc ?? null;

    if (existing) {
      if (existing.deletedAt) {
        await this.accountRepo.restore(existing.id);
      }
      existing.deletedAt = null;
      existing.accountName = params.accountName;
      existing.handleOrSummary = params.handleOrSummary;
      existing.externalAccountId = params.externalAccountId;
      existing.channelSpec = params.channelSpec;
      existing.isConnected = true;
      existing.accessTokenEnc = accessTokenEnc;
      existing.refreshTokenEnc = refreshTokenEnc;
      existing.tokenExpiresAt = params.tokenExpiresAt ?? existing.tokenExpiresAt ?? null;
      existing.scopesJson = params.scopes;
      existing.updatedBy = params.userId;
      return this.accountRepo.save(existing);
    }

    return this.accountRepo.save(
      this.accountRepo.create({
        organizationId: params.organizationId,
        platform: params.platform,
        accountName: params.accountName,
        handleOrSummary: params.handleOrSummary,
        externalAccountId: params.externalAccountId,
        channelSpec: params.channelSpec,
        isConnected: true,
        accessTokenEnc,
        refreshTokenEnc,
        tokenExpiresAt: params.tokenExpiresAt ?? null,
        scopesJson: params.scopes,
        createdBy: params.userId,
        updatedBy: params.userId,
      }),
    );
  }

  private async assertReferencedResources(
    organizationId: string,
    socialAccountId?: string,
    libraryItemId?: string,
    projectId?: string,
  ): Promise<void> {
    if (projectId) {
      const project = await this.projectRepo.findOne({
        where: { id: projectId, organizationId },
      });
      if (!project) {
        throw new ForbiddenException('Project does not belong to this workspace.');
      }
    }
    if (socialAccountId) {
      const account = await this.accountRepo.findOne({
        where: { id: socialAccountId, organizationId },
      });
      if (!account) {
        throw new ForbiddenException('Social account does not belong to this workspace.');
      }
    }
    if (libraryItemId) {
      const item = await this.libraryRepo.findOne({
        where: { id: libraryItemId, organizationId },
      });
      if (!item) {
        throw new ForbiddenException('Creative library item does not belong to this workspace.');
      }
    }
  }

  private getOAuthDescriptor(platform: SocialPlatform): PlatformOAuthDescriptor {
    switch (platform) {
      case 'meta':
      case 'instagram':
        return {
          authorizeUrl: 'https://www.facebook.com/v22.0/dialog/oauth',
          tokenUrl: 'https://graph.facebook.com/v22.0/oauth/access_token',
          scopes: ['ads_management', 'ads_read', 'business_management'],
          channelSpec: platform === 'instagram' ? 'Reels & Stories' : 'Feed & Reels',
          clientId: this.socialOAuth.metaAppId,
          clientSecret: this.socialOAuth.metaAppSecret,
          clientIdParam: 'client_id',
          envHelp: 'META_APP_ID and META_APP_SECRET',
        };
      case 'tiktok':
        return {
          authorizeUrl: 'https://www.tiktok.com/v2/auth/authorize/',
          tokenUrl: 'https://open.tiktokapis.com/v2/oauth/token/',
          scopes: ['user.info.basic', 'video.upload', 'ad.management'],
          channelSpec: 'For You & Spark Ads',
          clientId: this.socialOAuth.tiktokClientKey,
          clientSecret: this.socialOAuth.tiktokClientSecret,
          clientIdParam: 'client_key',
          envHelp: 'TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET',
        };
      case 'youtube':
        return {
          authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
          tokenUrl: 'https://oauth2.googleapis.com/token',
          scopes: [
            'https://www.googleapis.com/auth/youtube.upload',
            'https://www.googleapis.com/auth/adwords',
          ],
          channelSpec: 'Shorts & In-Stream',
          clientId: this.socialOAuth.youtubeClientId,
          clientSecret: this.socialOAuth.youtubeClientSecret,
          clientIdParam: 'client_id',
          envHelp: 'YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET',
        };
      case 'linkedin':
        return {
          authorizeUrl: 'https://www.linkedin.com/oauth/v2/authorization',
          tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken',
          scopes: ['rw_ads', 'r_ads_reporting'],
          channelSpec: 'Sponsored Content & Video',
          clientId: this.socialOAuth.linkedinClientId,
          clientSecret: this.socialOAuth.linkedinClientSecret,
          clientIdParam: 'client_id',
          envHelp: 'LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET',
        };
      case 'pinterest':
        return {
          authorizeUrl: 'https://www.pinterest.com/oauth/',
          tokenUrl: 'https://api.pinterest.com/v5/oauth/token',
          scopes: ['ads:read', 'ads:write', 'pins:read'],
          channelSpec: 'Idea Pins & Promoted Video',
          clientId: this.socialOAuth.pinterestAppId,
          clientSecret: this.socialOAuth.pinterestAppSecret,
          clientIdParam: 'client_id',
          envHelp: 'PINTEREST_APP_ID and PINTEREST_APP_SECRET',
        };
    }
  }
}

import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';
import { randomBytes } from 'node:crypto';
import { DataSource, IsNull, Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import type { AuthenticatedUser, JwtAccessPayload } from '../../common/auth/auth.types';
import {
  encryptSecret,
  hashPassword,
  parseDurationToMs,
  sha256Hex,
  verifyPassword,
} from '../../common/security/crypto.util';
import type { AuthConfig } from '../../config/configuration';
import {
  OrganizationEntity,
  OrganizationMemberEntity,
  ProjectEntity,
  UserEntity,
  UserOAuthIdentityEntity,
  UserSessionEntity,
  type NotificationPrefs,
  type OrgMemberRole,
} from '../../database/entities/identity.entities';
import { RedisService } from '../redis/redis.service';
import type {
  ForgotPasswordDto,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  RegisterDto,
  ResetPasswordDto,
  SsoExchangeDto,
} from './dto/auth.dto';
import { SsoVerifierService } from './sso-verifier.service';

export interface SessionClientMeta {
  userAgent?: string | null;
  ipAddress?: string | null;
}

export interface SanitizedUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  company: string | null;
  jobRole: string | null;
  defaultLanguage: string;
  timezone: string;
  systemRole: UserEntity['systemRole'];
  emailVerifiedAt: Date | null;
  notificationPrefs: NotificationPrefs;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  role: OrgMemberRole;
  creditBalance: number;
  paygEnabled: boolean;
}

export interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresInMs: number;
  user: SanitizedUser;
  workspaces: WorkspaceSummary[];
}

const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  renderComplete: true,
  weeklyDigest: true,
  competitorRadar: false,
};

export function buildWorkspaceSlug(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = randomBytes(3).toString('hex');
  return `${base || 'workspace'}-${suffix}`;
}

export function sanitizeUser(user: UserEntity): SanitizedUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    company: user.company,
    jobRole: user.jobRole,
    defaultLanguage: user.defaultLanguage,
    timezone: user.timezone,
    systemRole: user.systemRole,
    emailVerifiedAt: user.emailVerifiedAt,
    notificationPrefs: user.notificationPrefsJson ?? DEFAULT_NOTIFICATION_PREFS,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

@Injectable()
export class AuthService {
  private readonly authConfig: AuthConfig;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(UserEntity) private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(UserOAuthIdentityEntity)
    private readonly oauthRepo: Repository<UserOAuthIdentityEntity>,
    @InjectRepository(UserSessionEntity) private readonly sessionRepo: Repository<UserSessionEntity>,
    @InjectRepository(OrganizationMemberEntity)
    private readonly memberRepo: Repository<OrganizationMemberEntity>,
    private readonly jwtService: JwtService,
    private readonly redisService: RedisService,
    private readonly ssoVerifier: SsoVerifierService,
    private readonly logger: PinoLogger,
    configService: ConfigService,
  ) {
    this.logger.setContext(AuthService.name);
    this.authConfig = configService.getOrThrow<AuthConfig>('auth');
  }

  async register(dto: RegisterDto, meta: SessionClientMeta): Promise<AuthTokenResponse> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.userRepo.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await hashPassword(dto.password);

    const createdUser = await this.dataSource.transaction(async (manager) => {
      const uRepo = manager.getRepository(UserEntity);
      const orgRepo = manager.getRepository(OrganizationEntity);
      const mRepo = manager.getRepository(OrganizationMemberEntity);
      const projRepo = manager.getRepository(ProjectEntity);

      const user = uRepo.create({
        email,
        passwordHash,
        fullName: dto.fullName.trim(),
        company: dto.company?.trim() || null,
        systemRole: 'user',
        notificationPrefsJson: DEFAULT_NOTIFICATION_PREFS,
        lastLoginAt: new Date(),
        isActive: true,
      });
      await uRepo.save(user);

      const workspaceName =
        dto.workspaceName?.trim() || dto.company?.trim() || `${dto.fullName.trim()}'s Workspace`;
      const org = orgRepo.create({
        name: workspaceName,
        slug: buildWorkspaceSlug(workspaceName),
        ownerId: user.id,
        creditBalance: 50,
        paygEnabled: false,
        paygSpendingCapCents: 50000,
        createdBy: user.id,
        updatedBy: user.id,
      });
      await orgRepo.save(org);

      const membership = mRepo.create({
        organizationId: org.id,
        userId: user.id,
        role: 'owner',
        joinedAt: new Date(),
        createdBy: user.id,
        updatedBy: user.id,
      });
      await mRepo.save(membership);

      const defaultProject = projRepo.create({
        organizationId: org.id,
        name: 'Default Campaign',
        slug: 'default',
        description: 'Initial ad campaign workspace',
        status: 'active',
        createdBy: user.id,
        updatedBy: user.id,
      });
      await projRepo.save(defaultProject);

      return user;
    });

    return this.issueSessionTokens(createdUser, false, meta);
  }

  async login(dto: LoginDto, meta: SessionClientMeta): Promise<AuthTokenResponse> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.userRepo.findOne({ where: { email } });

    if (!user || !user.passwordHash || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const valid = await verifyPassword(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    user.lastLoginAt = new Date();
    await this.userRepo.save(user);

    return this.issueSessionTokens(user, Boolean(dto.rememberMe), meta);
  }

  async authenticateSso(dto: SsoExchangeDto, meta: SessionClientMeta): Promise<AuthTokenResponse> {
    const profile = await this.ssoVerifier.verify(dto);
    if (!profile.emailVerified || !profile.email?.trim() || !profile.providerUserId?.trim()) {
      throw new UnauthorizedException('SSO provider must supply a verified email and subject.');
    }

    const normalizedEmail = profile.email.trim().toLowerCase();

    const user = await this.dataSource.transaction(async (manager) => {
      const uRepo = manager.getRepository(UserEntity);
      const oRepo = manager.getRepository(UserOAuthIdentityEntity);
      const orgRepo = manager.getRepository(OrganizationEntity);
      const mRepo = manager.getRepository(OrganizationMemberEntity);
      const projRepo = manager.getRepository(ProjectEntity);

      let identity = await oRepo.findOne({
        where: { provider: profile.provider, providerUserId: profile.providerUserId },
      });

      let targetUser: UserEntity | null = null;
      if (identity) {
        targetUser = await uRepo.findOne({ where: { id: identity.userId } });
        if (!targetUser) {
          throw new UnauthorizedException('Linked user account is unavailable.');
        }
        if (!targetUser.isActive) {
          throw new UnauthorizedException('User account is disabled.');
        }
        targetUser.lastLoginAt = new Date();
        if (!targetUser.avatarUrl && profile.avatarUrl) {
          targetUser.avatarUrl = profile.avatarUrl;
        }
        await uRepo.save(targetUser);
      } else {
        targetUser = await uRepo.findOne({ where: { email: normalizedEmail } });

        if (!targetUser) {
          targetUser = uRepo.create({
            email: normalizedEmail,
            passwordHash: null,
            fullName: profile.fullName,
            avatarUrl: profile.avatarUrl,
            systemRole: 'user',
            emailVerifiedAt: new Date(),
            notificationPrefsJson: DEFAULT_NOTIFICATION_PREFS,
            lastLoginAt: new Date(),
            isActive: true,
          });
          await uRepo.save(targetUser);

          const workspaceName = `${profile.fullName}'s Workspace`;
          const org = orgRepo.create({
            name: workspaceName,
            slug: buildWorkspaceSlug(workspaceName),
            ownerId: targetUser.id,
            creditBalance: 50,
            paygEnabled: false,
            paygSpendingCapCents: 50000,
            createdBy: targetUser.id,
            updatedBy: targetUser.id,
          });
          await orgRepo.save(org);

          await mRepo.save(
            mRepo.create({
              organizationId: org.id,
              userId: targetUser.id,
              role: 'owner',
              joinedAt: new Date(),
              createdBy: targetUser.id,
              updatedBy: targetUser.id,
            }),
          );

          await projRepo.save(
            projRepo.create({
              organizationId: org.id,
              name: 'Default Campaign',
              slug: 'default',
              status: 'active',
              createdBy: targetUser.id,
              updatedBy: targetUser.id,
            }),
          );
        } else {
          if (!targetUser.isActive) {
            throw new UnauthorizedException('User account is disabled.');
          }
          if (targetUser.systemRole !== 'user') {
            throw new ConflictException('Privileged accounts cannot be auto-linked via SSO.');
          }
          if (!targetUser.emailVerifiedAt) {
            throw new ConflictException(
              'An account with this email already exists with an unverified email address and cannot be auto-linked.',
            );
          }

          const existingProviderLink = await oRepo.findOne({
            where: { userId: targetUser.id, provider: profile.provider },
          });
          if (
            existingProviderLink &&
            existingProviderLink.providerUserId !== profile.providerUserId
          ) {
            throw new ConflictException(
              `Another ${profile.provider} identity is already linked to this account.`,
            );
          }

          targetUser.lastLoginAt = new Date();
          if (!targetUser.avatarUrl && profile.avatarUrl) {
            targetUser.avatarUrl = profile.avatarUrl;
          }
          await uRepo.save(targetUser);
        }
      }

      const encryptedAccess = profile.accessToken
        ? encryptSecret(profile.accessToken, this.authConfig.tokenEncryptionKey)
        : null;
      const encryptedRefresh = profile.refreshToken
        ? encryptSecret(profile.refreshToken, this.authConfig.tokenEncryptionKey)
        : null;

      if (!identity) {
        identity = oRepo.create({
          userId: targetUser.id,
          provider: profile.provider,
          providerUserId: profile.providerUserId,
          email: normalizedEmail,
          accessTokenEnc: encryptedAccess,
          refreshTokenEnc: encryptedRefresh,
        });
      } else {
        identity.email = normalizedEmail;
        if (encryptedAccess) identity.accessTokenEnc = encryptedAccess;
        if (encryptedRefresh) identity.refreshTokenEnc = encryptedRefresh;
      }
      await oRepo.save(identity);

      return targetUser;
    });

    return this.issueSessionTokens(user, Boolean(dto.rememberMe), meta);
  }

  async refresh(dto: RefreshTokenDto, meta: SessionClientMeta): Promise<AuthTokenResponse> {
    const refreshTokenHash = sha256Hex(dto.refreshToken.trim());
    const session = await this.sessionRepo.findOne({ where: { refreshTokenHash } });

    if (!session) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    if (session.revokedAt) {
      // Refresh token reuse detected — revoke all active sessions for this user
      await this.revokeAllUserSessions(session.userId);
      throw new UnauthorizedException('Refresh token was already rotated or revoked.');
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Refresh token has expired.');
    }

    const user = await this.userRepo.findOne({ where: { id: session.userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account is unavailable.');
    }

    session.revokedAt = new Date();
    await this.sessionRepo.save(session);
    await this.markSessionRevokedInRedis(session.id);

    return this.issueSessionTokens(user, session.rememberMe, meta);
  }

  async logout(user: AuthenticatedUser, dto: LogoutDto): Promise<{ success: true }> {
    if (dto.allSessions) {
      await this.revokeAllUserSessions(user.id);
      await this.markSessionRevokedInRedis(user.sessionId);
      return { success: true };
    }

    const currentSession = await this.sessionRepo.findOne({
      where: { id: user.sessionId, userId: user.id, revokedAt: IsNull() },
    });
    if (currentSession) {
      currentSession.revokedAt = new Date();
      await this.sessionRepo.save(currentSession);
    }
    await this.markSessionRevokedInRedis(user.sessionId);

    if (dto.refreshToken) {
      const hash = sha256Hex(dto.refreshToken.trim());
      const matched = await this.sessionRepo.findOne({
        where: { refreshTokenHash: hash, userId: user.id, revokedAt: IsNull() },
      });
      if (matched) {
        matched.revokedAt = new Date();
        await this.sessionRepo.save(matched);
        await this.markSessionRevokedInRedis(matched.id);
      }
    }

    return { success: true };
  }

  async getMe(userId: string): Promise<{ user: SanitizedUser; workspaces: WorkspaceSummary[] }> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account not found.');
    }
    const workspaces = await this.listUserWorkspaces(userId);
    return { user: sanitizeUser(user), workspaces };
  }

  async listSessions(userId: string) {
    const sessions = await this.sessionRepo.find({
      where: { userId, revokedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });

    return sessions
      .filter((s) => s.expiresAt.getTime() > Date.now())
      .map((s) => ({
        id: s.id,
        userAgent: s.userAgent,
        ipAddress: s.ipAddress,
        rememberMe: s.rememberMe,
        expiresAt: s.expiresAt,
        createdAt: s.createdAt,
      }));
  }

  async revokeSession(userId: string, sessionId: string): Promise<{ success: true }> {
    const session = await this.sessionRepo.findOne({
      where: { id: sessionId, userId },
    });
    if (!session) {
      throw new BadRequestException('Session not found.');
    }
    if (!session.revokedAt) {
      session.revokedAt = new Date();
      await this.sessionRepo.save(session);
    }
    await this.markSessionRevokedInRedis(sessionId);
    return { success: true };
  }

  async requestPasswordReset(dto: ForgotPasswordDto): Promise<{ accepted: true; message: string }> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.userRepo.findOne({ where: { email } });

    if (user && user.isActive) {
      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = sha256Hex(rawToken);
      await this.redisService.setJson(
        `pwd_reset:${tokenHash}`,
        { userId: user.id, email: user.email },
        15 * 60,
      );
      this.logger.info(
        { userId: user.id },
        'Password reset token generated and stored in Redis (15m TTL)',
      );
    }

    return {
      accepted: true,
      message: 'If an active account matches that email, password reset instructions have been queued.',
    };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ success: true }> {
    const tokenHash = sha256Hex(dto.token.trim());
    const resetKey = `pwd_reset:${tokenHash}`;
    const record = await this.redisService.getJson<{ userId: string; email: string }>(resetKey);

    if (!record?.userId) {
      throw new BadRequestException('Invalid or expired password reset token.');
    }

    await this.redisService.del(resetKey);

    const user = await this.userRepo.findOne({ where: { id: record.userId } });
    if (!user || !user.isActive) {
      throw new BadRequestException('User account is unavailable.');
    }

    user.passwordHash = await hashPassword(dto.newPassword);
    await this.userRepo.save(user);
    await this.revokeAllUserSessions(user.id);

    return { success: true };
  }

  async listUserWorkspaces(userId: string): Promise<WorkspaceSummary[]> {
    const memberships = await this.memberRepo.find({
      where: { userId },
      relations: { organization: true },
      order: { createdAt: 'ASC' },
    });

    return memberships
      .filter((m) => m.organization && !m.organization.deletedAt)
      .map((m) => ({
        id: m.organization.id,
        name: m.organization.name,
        slug: m.organization.slug,
        role: m.role,
        creditBalance: m.organization.creditBalance,
        paygEnabled: m.organization.paygEnabled,
      }));
  }

  private async issueSessionTokens(
    user: UserEntity,
    rememberMe: boolean,
    meta: SessionClientMeta,
  ): Promise<AuthTokenResponse> {
    const sessionId = uuidv4();
    const rawRefreshSecret = randomBytes(40).toString('hex');
    const refreshToken = `${sessionId}.${rawRefreshSecret}`;
    const refreshTokenHash = sha256Hex(refreshToken);

    const refreshTtl = rememberMe
      ? this.authConfig.refreshTtlRemember
      : this.authConfig.refreshTtlDefault;
    const refreshMs = parseDurationToMs(refreshTtl);
    const expiresAt = new Date(Date.now() + refreshMs);

    const session = this.sessionRepo.create({
      id: sessionId,
      userId: user.id,
      refreshTokenHash,
      userAgent: meta.userAgent?.slice(0, 512) ?? null,
      ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
      rememberMe,
      expiresAt,
      revokedAt: null,
    });
    await this.sessionRepo.save(session);

    const accessPayload: JwtAccessPayload = {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      systemRole: user.systemRole,
      sid: sessionId,
      type: 'access',
    };

    const accessExpiresInSec = Math.max(
      60,
      Math.floor(parseDurationToMs(this.authConfig.accessTtl) / 1000),
    );

    const accessToken = await this.jwtService.signAsync(accessPayload, {
      secret: this.authConfig.accessSecret,
      expiresIn: accessExpiresInSec,
    });

    const workspaces = await this.listUserWorkspaces(user.id);

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresInMs: accessExpiresInSec * 1000,
      user: sanitizeUser(user),
      workspaces,
    };
  }

  async revokeAllUserSessions(userId: string, extraSessionIds: string[] = []): Promise<number> {
    const activeSessions = await this.sessionRepo.find({
      where: { userId, revokedAt: IsNull() },
    });

    if (activeSessions.length > 0) {
      const now = new Date();
      for (const s of activeSessions) {
        s.revokedAt = now;
      }
      await this.sessionRepo.save(activeSessions);
    }

    const sessionIdsToRevoke = Array.from(
      new Set([
        ...activeSessions.map((s) => s.id),
        ...extraSessionIds.filter((sid) => typeof sid === 'string' && sid.trim().length > 0),
      ]),
    );
    await Promise.allSettled(
      sessionIdsToRevoke.map((sid) => this.markSessionRevokedInRedis(sid)),
    );

    return activeSessions.length;
  }

  private async markSessionRevokedInRedis(sessionId: string): Promise<void> {
    if (this.redisService.client.status !== 'ready') return;
    const ttlSec = Math.max(
      60,
      Math.ceil(parseDurationToMs(this.authConfig.accessTtl) / 1000),
    );
    await this.redisService.client
      .set(`revoked_sid:${sessionId}`, '1', 'EX', ttlSec)
      .catch(() => undefined);
  }
}

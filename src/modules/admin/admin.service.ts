import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { encryptSecret, timingSafeEqualStrings } from '../../common/security/crypto.util';
import { validateExternalUrl } from '../../common/security/ssrf.util';
import type { AuthConfig } from '../../config/configuration';
import { UserEntity } from '../../database/entities/identity.entities';
import {
  AdminSettingEntity,
  FeatureFlagEntity,
  ProviderEntity,
  ProviderSettingEntity,
  type ProviderCapability,
} from '../../database/entities/platform-admin.entities';
import { RedisService } from '../redis/redis.service';
import { AuthService, sanitizeUser } from '../auth/auth.service';
import type {
  BootstrapAdminDto,
  UpdateFeatureFlagDto,
  UpdateProviderDto,
  UpdateUserRoleAdminDto,
  UpsertAdminSettingDto,
  UpsertProviderSettingDto,
} from './dto/admin.dto';

export const ADMIN_BOOTSTRAP_CLAIMED_KEY = 'security.admin_bootstrap_claimed';

@Injectable()
export class AdminService {
  private readonly authConfig: AuthConfig;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(ProviderEntity)
    private readonly providerRepo: Repository<ProviderEntity>,
    @InjectRepository(ProviderSettingEntity)
    private readonly providerSettingRepo: Repository<ProviderSettingEntity>,
    @InjectRepository(FeatureFlagEntity)
    private readonly flagRepo: Repository<FeatureFlagEntity>,
    @InjectRepository(AdminSettingEntity)
    private readonly adminSettingRepo: Repository<AdminSettingEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    private readonly redisService: RedisService,
    private readonly authService: AuthService,
    configService: ConfigService,
  ) {
    this.authConfig = configService.getOrThrow<AuthConfig>('auth');
  }

  async bootstrapFirstAdmin(
    userId: string,
    dto: BootstrapAdminDto,
    currentSessionId?: string,
  ) {
    const configuredSecret = this.authConfig.adminBootstrapSecret.trim();
    if (!configuredSecret) {
      throw new ServiceUnavailableException(
        'Admin bootstrap is disabled because ADMIN_BOOTSTRAP_SECRET is not configured.',
      );
    }

    const suppliedSecret =
      typeof dto.bootstrapSecret === 'string' ? dto.bootstrapSecret.trim() : '';
    if (!suppliedSecret || !timingSafeEqualStrings(suppliedSecret, configuredSecret)) {
      throw new ForbiddenException('Invalid admin bootstrap secret.');
    }

    const promoted = await this.dataSource.transaction(async (manager) => {
      const uRepo = manager.getRepository(UserEntity);
      const settingRepo = manager.getRepository(AdminSettingEntity);

      const claimedRecord = await settingRepo.findOne({
        where: { settingKey: ADMIN_BOOTSTRAP_CLAIMED_KEY },
      });
      if (claimedRecord) {
        throw new ConflictException('Initial administrator bootstrap has already been completed.');
      }

      const existingAdminCount = await uRepo.count({
        where: { systemRole: In(['admin', 'super_admin']) },
      });
      if (existingAdminCount > 0) {
        throw new ConflictException(
          'Initial administrator has already been claimed. Additional admins must be promoted by an existing super_admin.',
        );
      }

      const user = await uRepo.findOne({ where: { id: userId } });
      if (!user || !user.isActive) {
        throw new NotFoundException('User account not found.');
      }

      user.systemRole = 'super_admin';
      user.updatedBy = userId;
      const savedUser = await uRepo.save(user);

      await settingRepo.save(
        settingRepo.create({
          settingKey: ADMIN_BOOTSTRAP_CLAIMED_KEY,
          category: 'security',
          valueJson: {
            claimedByUserId: userId,
            claimedAt: new Date().toISOString(),
          },
          description: 'Immutable one-time claim marker for initial super_admin bootstrap.',
          isPublic: false,
          createdBy: userId,
          updatedBy: userId,
        }),
      );

      return savedUser;
    });

    await this.authService.revokeAllUserSessions(
      promoted.id,
      currentSessionId ? [currentSessionId] : [],
    );

    return {
      promoted: true,
      reauthRequired: true,
      user: sanitizeUser(promoted),
    };
  }

  // --- Providers ---

  async listProviders(capability?: ProviderCapability) {
    const providers = await this.providerRepo.find({
      where: capability ? { capability } : {},
      order: { capability: 'ASC', priority: 'ASC' },
    });

    const settings = await this.providerSettingRepo.find();
    const settingsByProvider = new Map<string, Array<Record<string, unknown>>>();

    for (const s of settings) {
      const list = settingsByProvider.get(s.providerId) ?? [];
      list.push({
        id: s.id,
        settingKey: s.settingKey,
        environment: s.environment,
        isSecret: s.isSecret,
        settingValueJson: s.isSecret ? null : s.settingValueJson,
        secretConfigured: s.isSecret ? Boolean(s.encryptedValue) : undefined,
        updatedAt: s.updatedAt,
      });
      settingsByProvider.set(s.providerId, list);
    }

    return providers.map((p) => ({
      ...p,
      settings: settingsByProvider.get(p.id) ?? [],
    }));
  }

  async getEnabledProvidersForCapability(capability: ProviderCapability): Promise<ProviderEntity[]> {
    return this.providerRepo.find({
      where: { capability, isEnabled: true },
      order: { priority: 'ASC' },
    });
  }

  async updateProvider(slug: string, adminUserId: string, dto: UpdateProviderDto) {
    const provider = await this.providerRepo.findOne({ where: { slug } });
    if (!provider) {
      throw new NotFoundException(`Provider "${slug}" not found.`);
    }

    if (dto.fallbackProviderSlug !== undefined && dto.fallbackProviderSlug !== null) {
      if (dto.fallbackProviderSlug === slug) {
        throw new BadRequestException('A provider cannot fall back to itself.');
      }
      const fallback = await this.providerRepo.findOne({
        where: { slug: dto.fallbackProviderSlug },
      });
      if (!fallback || fallback.capability !== provider.capability) {
        throw new BadRequestException(
          `Fallback provider "${dto.fallbackProviderSlug}" must exist with capability "${provider.capability}".`,
        );
      }
    }

    let validatedBaseUrl: string | undefined;
    if (dto.baseUrl !== undefined) {
      validatedBaseUrl = (
        await validateExternalUrl(dto.baseUrl.trim(), { httpsOnly: true })
      )
        .toString()
        .replace(/\/+$/, '');
    }

    Object.assign(provider, {
      ...(dto.isEnabled !== undefined ? { isEnabled: dto.isEnabled } : {}),
      ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
      ...(dto.healthStatus !== undefined ? { healthStatus: dto.healthStatus } : {}),
      ...(validatedBaseUrl !== undefined ? { baseUrl: validatedBaseUrl } : {}),
      ...(dto.rateLimitRpm !== undefined ? { rateLimitRpm: dto.rateLimitRpm } : {}),
      ...(dto.timeoutMs !== undefined ? { timeoutMs: dto.timeoutMs } : {}),
      ...(dto.supportsFallback !== undefined ? { supportsFallback: dto.supportsFallback } : {}),
      ...(dto.fallbackProviderSlug !== undefined
        ? { fallbackProviderSlug: dto.fallbackProviderSlug }
        : {}),
      updatedBy: adminUserId,
    });

    const saved = await this.providerRepo.save(provider);
    await this.invalidateCacheKey(`providers:enabled:${provider.capability}`);
    return saved;
  }

  async upsertProviderSetting(slug: string, adminUserId: string, dto: UpsertProviderSettingDto) {
    const provider = await this.providerRepo.findOne({ where: { slug } });
    if (!provider) {
      throw new NotFoundException(`Provider "${slug}" not found.`);
    }

    const environment = dto.environment?.trim() || 'all';
    let setting = await this.providerSettingRepo.findOne({
      where: { providerId: provider.id, settingKey: dto.settingKey.trim(), environment },
    });

    const isSecret = Boolean(dto.isSecret || dto.secretValue !== undefined);
    const encryptedValue =
      dto.secretValue !== undefined
        ? encryptSecret(dto.secretValue, this.authConfig.tokenEncryptionKey)
        : setting?.encryptedValue ?? null;

    if (!setting) {
      setting = this.providerSettingRepo.create({
        providerId: provider.id,
        settingKey: dto.settingKey.trim(),
        settingValueJson: isSecret ? null : dto.settingValueJson ?? null,
        isSecret,
        encryptedValue,
        environment,
        createdBy: adminUserId,
        updatedBy: adminUserId,
      });
    } else {
      setting.isSecret = isSecret;
      setting.settingValueJson = isSecret ? null : dto.settingValueJson ?? setting.settingValueJson;
      if (dto.secretValue !== undefined) {
        setting.encryptedValue = encryptedValue;
      }
      setting.updatedBy = adminUserId;
    }

    const saved = await this.providerSettingRepo.save(setting);
    await this.invalidateCacheKey(`providers:enabled:${provider.capability}`);

    return {
      id: saved.id,
      providerId: saved.providerId,
      settingKey: saved.settingKey,
      environment: saved.environment,
      isSecret: saved.isSecret,
      settingValueJson: saved.isSecret ? null : saved.settingValueJson,
      secretConfigured: saved.isSecret ? Boolean(saved.encryptedValue) : undefined,
      updatedAt: saved.updatedAt,
    };
  }

  // --- Feature Flags ---

  async listFeatureFlags() {
    return this.flagRepo.find({ order: { flagKey: 'ASC' } });
  }

  async isFeatureEnabled(flagKey: string): Promise<boolean> {
    const flag = await this.flagRepo.findOne({ where: { flagKey } });
    return Boolean(flag?.isEnabled);
  }

  async updateFeatureFlag(flagKey: string, adminUserId: string, dto: UpdateFeatureFlagDto) {
    const flag = await this.flagRepo.findOne({ where: { flagKey } });
    if (!flag) {
      throw new NotFoundException(`Feature flag "${flagKey}" not found.`);
    }

    if (dto.isEnabled !== undefined) flag.isEnabled = dto.isEnabled;
    if (dto.rolloutPct !== undefined) flag.rolloutPct = dto.rolloutPct;
    if (dto.rulesJson !== undefined) flag.rulesJson = dto.rulesJson;
    flag.updatedBy = adminUserId;

    const saved = await this.flagRepo.save(flag);
    await this.invalidateCacheKey('flags:all');
    if (flagKey === 'providers.auto_fallback') {
      await this.invalidateCacheKey('flags:auto_fallback');
    }
    return saved;
  }

  // --- Admin Settings ---

  async listAdminSettings(publicOnly = false) {
    return this.adminSettingRepo.find({
      where: publicOnly ? { isPublic: true } : {},
      order: { settingKey: 'ASC' },
    });
  }

  async upsertAdminSetting(settingKey: string, adminUserId: string, dto: UpsertAdminSettingDto) {
    if (settingKey.trim() === ADMIN_BOOTSTRAP_CLAIMED_KEY) {
      throw new ForbiddenException('Admin bootstrap claim marker cannot be modified.');
    }

    let setting = await this.adminSettingRepo.findOne({ where: { settingKey } });
    if (!setting) {
      setting = this.adminSettingRepo.create({
        settingKey,
        category: dto.category ?? 'system',
        valueJson: dto.valueJson,
        description: dto.description ?? null,
        isPublic: dto.isPublic ?? false,
        createdBy: adminUserId,
        updatedBy: adminUserId,
      });
    } else {
      if (dto.category !== undefined) setting.category = dto.category;
      setting.valueJson = dto.valueJson;
      if (dto.description !== undefined) setting.description = dto.description;
      if (dto.isPublic !== undefined) setting.isPublic = dto.isPublic;
      setting.updatedBy = adminUserId;
    }

    const saved = await this.adminSettingRepo.save(setting);
    await this.invalidateCacheKey('admin_settings:public');
    return saved;
  }

  // --- Admin User Management ---

  async listUsers() {
    const users = await this.userRepo.find({ order: { createdAt: 'DESC' }, take: 100 });
    return users.map(sanitizeUser);
  }

  async updateUserRole(targetUserId: string, adminUserId: string, dto: UpdateUserRoleAdminDto) {
    const user = await this.userRepo.findOne({ where: { id: targetUserId } });
    if (!user) throw new NotFoundException('User not found.');

    if (
      targetUserId === adminUserId &&
      (dto.systemRole !== user.systemRole || dto.isActive === false)
    ) {
      throw new BadRequestException(
        'Administrators cannot change their own system role or deactivate themselves.',
      );
    }

    const roleChanged = user.systemRole !== dto.systemRole;
    const deactivated = dto.isActive === false && user.isActive;

    if (
      user.systemRole === 'super_admin' &&
      (dto.systemRole !== 'super_admin' || dto.isActive === false)
    ) {
      const activeSuperAdminCount = await this.userRepo.count({
        where: { systemRole: 'super_admin', isActive: true },
      });
      if (activeSuperAdminCount <= 1) {
        throw new BadRequestException('Platform must retain at least one active super_admin.');
      }
    }

    user.systemRole = dto.systemRole;
    if (dto.isActive !== undefined) user.isActive = dto.isActive;
    user.updatedBy = adminUserId;
    await this.userRepo.save(user);

    if (roleChanged || deactivated) {
      await this.authService.revokeAllUserSessions(user.id);
    }

    return sanitizeUser(user);
  }

  private async invalidateCacheKey(key: string): Promise<void> {
    if (this.redisService.client.status !== 'ready') return;
    await this.redisService.del(key).catch(() => undefined);
  }
}

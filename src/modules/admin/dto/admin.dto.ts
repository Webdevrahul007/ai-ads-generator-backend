import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { SystemRole } from '../../../database/entities/identity.entities';
import type {
  AdminSettingCategory,
  ProviderHealthStatus,
} from '../../../database/entities/platform-admin.entities';

export class BootstrapAdminDto {
  @IsOptional()
  @IsString()
  @MaxLength(256)
  bootstrapSecret?: string;
}

export class UpdateProviderDto {
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  priority?: number;

  @IsOptional()
  @IsEnum(['healthy', 'degraded', 'down'])
  healthStatus?: ProviderHealthStatus;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @MaxLength(512)
  baseUrl?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  rateLimitRpm?: number;

  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(600000)
  timeoutMs?: number;

  @IsOptional()
  @IsBoolean()
  supportsFallback?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  fallbackProviderSlug?: string | null;
}

export class UpsertProviderSettingDto {
  @IsString()
  @MaxLength(120)
  settingKey: string;

  @IsOptional()
  settingValueJson?: unknown;

  @IsOptional()
  @IsBoolean()
  isSecret?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  secretValue?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  environment?: string;
}

export class UpdateFeatureFlagDto {
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  rolloutPct?: number;

  @IsOptional()
  @IsObject()
  rulesJson?: Record<string, unknown> | null;
}

export class UpsertAdminSettingDto {
  @IsOptional()
  @IsEnum(['billing', 'limits', 'providers', 'security', 'system'])
  category?: AdminSettingCategory;

  valueJson: unknown;

  @IsOptional()
  @IsString()
  @MaxLength(280)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}

export class UpdateUserRoleAdminDto {
  @IsEnum(['user', 'admin', 'super_admin'])
  systemRole: SystemRole;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

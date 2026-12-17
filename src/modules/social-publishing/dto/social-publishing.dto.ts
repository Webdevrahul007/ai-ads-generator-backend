import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type {
  CampaignObjective,
  SocialPlatform,
} from '../../../database/entities/social-ads.entities';

export const SOCIAL_PLATFORMS: readonly SocialPlatform[] = [
  'meta',
  'tiktok',
  'youtube',
  'instagram',
  'linkedin',
  'pinterest',
];

export class StartSocialOAuthDto {
  @IsIn(SOCIAL_PLATFORMS)
  platform!: SocialPlatform;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  accountHint?: string;
}

export class ManualSocialConnectDto {
  @IsIn(SOCIAL_PLATFORMS)
  platform!: SocialPlatform;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  accountName!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(255)
  handleOrSummary!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  externalAccountId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  channelSpec?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  accessToken?: string;
}

export class CreateAdCampaignDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  campaignName!: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsUUID()
  socialAccountId?: string;

  @IsOptional()
  @IsUUID()
  libraryItemId?: string;

  @IsOptional()
  @IsIn(['conversions', 'traffic', 'awareness', 'leads'])
  objective?: CampaignObjective;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(100)
  @Max(100_000_000)
  dailyBudgetCents?: number;

  @IsOptional()
  @IsString()
  @MaxLength(8)
  currency?: string;

  @IsOptional()
  @IsObject()
  targetingJson?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  creativeConfigJson?: Record<string, unknown>;
}

export class UpdateAdCampaignDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  campaignName?: string;

  @IsOptional()
  @IsUUID()
  socialAccountId?: string;

  @IsOptional()
  @IsUUID()
  libraryItemId?: string;

  @IsOptional()
  @IsIn(['conversions', 'traffic', 'awareness', 'leads'])
  objective?: CampaignObjective;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(100)
  @Max(100_000_000)
  dailyBudgetCents?: number;

  @IsOptional()
  @IsObject()
  targetingJson?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  creativeConfigJson?: Record<string, unknown>;
}

export class UpdateCampaignStatusDto {
  @IsIn(['active', 'paused'])
  status!: 'active' | 'paused';
}

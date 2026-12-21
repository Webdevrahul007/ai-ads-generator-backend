import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type {
  CompetitorBadgeTone,
  CompetitorPlatform,
  CompetitorTag,
} from '../../../database/entities/brand-commerce.entities';

export class CreateCompetitorDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  domain?: string;

  @IsOptional()
  @IsIn(['UGC', 'Video', 'Static'])
  primaryTag?: CompetitorTag;

  @IsOptional()
  @IsIn(['yellow', 'blue', 'pink'])
  badgeTone?: CompetitorBadgeTone;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  thumbnailUrl?: string;

  @IsOptional()
  @IsBoolean()
  fetchMetadata?: boolean;
}

export class CreateCompetitorAdDto {
  @IsOptional()
  @IsUUID()
  competitorId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  competitorName!: string;

  @IsIn(['Meta', 'TikTok', 'YouTube'])
  platform!: CompetitorPlatform;

  @IsString()
  @MinLength(2)
  @MaxLength(64)
  formatLabel!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3650)
  daysActive?: number;

  @IsString()
  @MinLength(2)
  @MaxLength(2000)
  hook!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  fullScript?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  ctaLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  pitchAngle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  tone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  visualStyle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  pacing?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  adUrl?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  videoUrl?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  thumbnailUrl?: string;

  @IsOptional()
  @IsIn(['9:16', '16:9', '1:1', '4:5'])
  aspectRatio?: '9:16' | '16:9' | '1:1' | '4:5';

  @IsOptional()
  @IsString()
  @MaxLength(160)
  externalAdId?: string;
}

export class UpdateCompetitorAdDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  formatLabel?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3650)
  daysActive?: number;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(2000)
  hook?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  fullScript?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  ctaLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  pitchAngle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  tone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  visualStyle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  pacing?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  adUrl?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  videoUrl?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  thumbnailUrl?: string;

  @IsOptional()
  @IsIn(['9:16', '16:9', '1:1', '4:5'])
  aspectRatio?: '9:16' | '16:9' | '1:1' | '4:5';
}

export class ToggleSavedAdDto {
  @IsBoolean()
  isSaved!: boolean;
}

export class RemixCompetitorAdDto {
  @IsOptional()
  @IsIn(['same_style', 'counter'])
  strategy?: 'same_style' | 'counter';

  @IsOptional()
  @IsIn(['ugc', 'render', 'video', 'image'])
  mode?: 'ugc' | 'render' | 'video' | 'image';

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ArrayUnique()
  @IsIn(['ugc', 'render', 'video', 'image'], { each: true })
  modes?: Array<'ugc' | 'render' | 'video' | 'image'>;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsUUID()
  brandKitId?: string;

  @IsOptional()
  @IsUUID()
  productId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  actorId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  actorName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  templateId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  preferredProviderSlug?: string;

  @IsOptional()
  @IsIn(['9:16', '16:9', '1:1', '4:5'])
  aspectRatio?: '9:16' | '16:9' | '1:1' | '4:5';

  @IsOptional()
  @IsString()
  @MaxLength(120)
  pitchAngle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  tone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  visualStyle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  pacing?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  ctaLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  styleNotes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1200)
  customBrief?: string;

  @IsOptional()
  @IsBoolean()
  useCompetitorMediaAsSource?: boolean;

  @IsOptional()
  @IsBoolean()
  launchVariants?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  idempotencyKey?: string;
}

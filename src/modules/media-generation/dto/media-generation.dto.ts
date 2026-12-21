import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import type {
  AssetType,
  LibraryItemStatus,
  LibraryItemType,
} from '../../../database/entities/media-generation.entities';

export class VariantStyleBlueprintDto {
  @IsIn(['same_style', 'counter'])
  strategy!: 'same_style' | 'counter';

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
  @MaxLength(240)
  hookPattern?: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  scriptCadence?: string;
}

export class OrchestrateFourVariantsDto {
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  briefPrompt!: string;

  @IsIn(['ugc', 'render', 'video', 'image'])
  mode!: 'ugc' | 'render' | 'video' | 'image';

  @IsOptional()
  @IsIn(['9:16', '16:9', '1:1', '4:5'])
  aspectRatio?: '9:16' | '16:9' | '1:1' | '4:5';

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
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  sourceMediaUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  templateId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  preferredProviderSlug?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => VariantStyleBlueprintDto)
  styleBlueprint?: VariantStyleBlueprintDto;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class GenerateAdsFromProductUrlDto {
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  url!: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ArrayUnique()
  @IsIn(['image', 'video', 'ugc', 'render'], { each: true })
  modes?: Array<'image' | 'video' | 'ugc' | 'render'>;

  @IsOptional()
  @IsString()
  @MaxLength(1600)
  briefPrompt?: string;

  @IsOptional()
  @IsIn(['9:16', '16:9', '1:1', '4:5'])
  aspectRatio?: '9:16' | '16:9' | '1:1' | '4:5';

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsUUID()
  brandKitId?: string;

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
  @MaxLength(100)
  idempotencyKey?: string;
}

export class SubmitShotstackRenderDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  templateId?: string;

  @IsOptional()
  @IsObject()
  timelineJson?: Record<string, unknown>;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  sourceMediaUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  headline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  ctaLabel?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(4)
  variantCount?: number;

  @IsOptional()
  @IsIn(['360p', '720p', '1080p', '4k'])
  resolution?: string;

  @IsOptional()
  @IsIn(['9:16', '16:9', '1:1', '4:5'])
  aspectRatio?: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsUUID()
  brandKitId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class PresignAssetUploadDto {
  @IsIn(['image', 'video', 'audio', 'logo', 'font', 'document'])
  assetType!: AssetType;

  @IsString()
  @MinLength(1)
  @MaxLength(180)
  filename!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(120)
  mimeType!: string;

  @IsInt()
  @Min(1)
  @Max(500 * 1024 * 1024)
  byteSize!: number;

  @IsOptional()
  @IsUUID()
  projectId?: string;
}

export class CreateLibraryItemDto {
  @IsIn(['ugc', 'video', 'image', 'render'])
  itemType!: LibraryItemType;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  brandName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  channel?: string;

  @IsOptional()
  @IsIn(['9:16', '16:9', '1:1', '4:5'])
  aspectRatio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(48)
  badgeLabel?: string;

  @IsOptional()
  @IsIn(['Draft', 'Generating', 'Ready', 'Exported', 'Failed'])
  status?: LibraryItemStatus;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  durationLabel?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  thumbnailUrl?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  mediaUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  promptOrScript?: string;

  @IsOptional()
  @IsArray()
  canvasLayersJson?: Record<string, unknown>[];

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsUUID()
  brandKitId?: string;

  @IsOptional()
  @IsUUID()
  generationJobId?: string;

  @IsOptional()
  @IsUUID()
  assetId?: string;
}

export class UpdateLibraryItemDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  channel?: string;

  @IsOptional()
  @IsIn(['Draft', 'Generating', 'Ready', 'Exported', 'Failed'])
  status?: LibraryItemStatus;

  @IsOptional()
  @IsArray()
  canvasLayersJson?: Record<string, unknown>[];

  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean;
}

export class CreatePublicShareDto {
  @IsUUID()
  libraryItemId!: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsBoolean()
  allowRemix?: boolean;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(64)
  password?: string;
}

export class VerifyPublicShareDto {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  password!: string;
}

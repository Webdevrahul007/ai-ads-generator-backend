import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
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
  ValidateNested,
} from 'class-validator';

export class LocalizationTargetDto {
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  locale!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(64)
  language!: string;

  @IsOptional()
  @IsString()
  @MaxLength(8)
  currency?: string;
}

export class LocalizeAdBatchDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => LocalizationTargetDto)
  targets!: LocalizationTargetDto[];

  @IsOptional()
  @IsString()
  @MaxLength(32)
  sourceLanguage?: string;

  @IsString()
  @MinLength(5)
  @MaxLength(4000)
  sourceScript!: string;

  @IsOptional()
  @IsString()
  @MaxLength(280)
  sourceHook?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  sourceCta?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  sourcePriceDisplay?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1024)
  sourceVideoUrl?: string;

  @IsOptional()
  @IsUUID()
  sourceLibraryItemId?: string;

  @IsOptional()
  @IsUUID()
  sourceUgcJobId?: string;

  @IsOptional()
  @IsUUID()
  productId?: string;

  @IsOptional()
  @IsUUID()
  brandKitId?: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsBoolean()
  enableLipSync?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  speakerNum?: number;

  @IsOptional()
  @IsBoolean()
  generateLocalizedUgc?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  actorId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  actorName?: string;

  @IsOptional()
  @IsIn(['9:16', '16:9', '1:1', '4:5'])
  aspectRatio?: '9:16' | '16:9' | '1:1' | '4:5';

  @IsOptional()
  @IsString()
  @MaxLength(100)
  idempotencyKey?: string;
}

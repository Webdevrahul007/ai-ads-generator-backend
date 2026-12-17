import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class GenerateVideoDto {
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  prompt!: string;

  @IsOptional()
  @IsInt()
  @IsIn([6, 15, 30])
  durationSec?: number;

  @IsOptional()
  @IsIn(['360p', '720p', '1080p', '4k'])
  resolution?: '360p' | '720p' | '1080p' | '4k';

  @IsOptional()
  @IsIn(['9:16', '16:9', '1:1', '4:5'])
  aspectRatio?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(1024)
  imageUrl?: string;

  @IsOptional()
  @IsBoolean()
  withAudio?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  preferredProviderSlug?: string;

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
  @MaxLength(120)
  idempotencyKey?: string;
}

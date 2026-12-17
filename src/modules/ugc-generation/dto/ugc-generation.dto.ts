import { IsIn, IsOptional, IsString, IsUrl, IsUUID, MaxLength, MinLength } from 'class-validator';

export class GenerateUgcDto {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  actorId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  actorName!: string;

  @IsString()
  @MinLength(5)
  @MaxLength(500)
  scriptText!: string;

  @IsOptional()
  @IsIn(['heygen', 'creatify'])
  preferredProviderSlug?: 'heygen' | 'creatify';

  @IsOptional()
  @IsIn(['9:16', '16:9', '1:1', '4:5'])
  aspectRatio?: '9:16' | '16:9' | '1:1' | '4:5';

  @IsOptional()
  @IsString()
  @MaxLength(16)
  durationLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  voiceStyle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  captionStyle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  hookQuote?: string;

  @IsOptional()
  @IsUUID()
  audioAssetId?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(1024)
  audioUrl?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(1024)
  productUrl?: string;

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

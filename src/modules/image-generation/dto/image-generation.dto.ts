import {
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
import type { ImageGenMode } from '../../../database/entities/media-generation.entities';

export class GenerateImageDto {
  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  prompt!: string;

  @IsOptional()
  @IsIn(['text_to_image', 'remix', 'product_shot'])
  mode?: ImageGenMode;

  @IsOptional()
  @IsIn(['1:1', '4:5', '9:16', '16:9', '2:3'])
  aspectRatio?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(4)
  count?: number;

  @IsOptional()
  @IsIn(['nano_banana', 'flux'])
  preferredProviderSlug?: 'nano_banana' | 'flux';

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(1024)
  referenceImageUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  negativePrompt?: string;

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

export class UpdateImageCanvasDto {
  @IsArray()
  svgLayersJson!: Record<string, unknown>[];

  @IsOptional()
  @IsIn(['png', 'jpg', 'webp', 'svg'])
  exportFormat?: 'png' | 'jpg' | 'webp' | 'svg';
}

export class ToggleFavoriteDto {
  @IsBoolean()
  isFavorited!: boolean;
}

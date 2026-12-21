import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { AdMetricSource } from '../../../database/entities/social-ads.entities';

export class RecordAdMetricDto {
  @IsDateString()
  dateStart!: string;

  @IsDateString()
  dateEnd!: string;

  @IsInt()
  @Min(0)
  @Max(100_000_000)
  impressions!: number;

  @IsInt()
  @Min(0)
  @Max(50_000_000)
  clicks!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  videoViews3s?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  videoThruPlays?: number;

  @IsInt()
  @Min(0)
  @Max(10_000_000)
  conversions!: number;

  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  spendCents!: number;

  @IsInt()
  @Min(0)
  @Max(10_000_000_000)
  revenueCents!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  frequency?: number;

  @IsOptional()
  @IsIn(['manual', 'meta_api', 'tiktok_api'])
  source?: AdMetricSource;
}

export class AutoIterateCampaignDto {
  @IsOptional()
  @IsIn(['image', 'video', 'ugc', 'render'])
  mode?: 'image' | 'video' | 'ugc' | 'render';

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ArrayUnique()
  @IsIn(['image', 'video', 'ugc', 'render'], { each: true })
  modes?: Array<'image' | 'video' | 'ugc' | 'render'>;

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
  @IsIn(['9:16', '16:9', '1:1', '4:5'])
  aspectRatio?: '9:16' | '16:9' | '1:1' | '4:5';

  @IsOptional()
  @IsIn(['same_style', 'counter'])
  strategy?: 'same_style' | 'counter';

  @IsOptional()
  @IsString()
  @MaxLength(800)
  customBrief?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  idempotencyKey?: string;
}

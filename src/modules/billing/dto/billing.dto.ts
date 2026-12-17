import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type { BillingCycle } from '../../../database/entities/billing.entities';

export class CreateSubscriptionCheckoutDto {
  @IsIn(['starter', 'growth', 'agency'])
  planSlug!: 'starter' | 'growth' | 'agency';

  @IsIn(['monthly', 'annual'])
  billingCycle!: BillingCycle;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(512)
  successUrl?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(512)
  cancelUrl?: string;
}

export class CreateTopupCheckoutDto {
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  packId!: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(512)
  successUrl?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(512)
  cancelUrl?: string;
}

export class CreatePortalSessionDto {
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(512)
  returnUrl?: string;
}

export class ChangePlanDto {
  @IsIn(['starter', 'growth', 'agency'])
  planSlug!: 'starter' | 'growth' | 'agency';

  @IsIn(['monthly', 'annual'])
  billingCycle!: BillingCycle;

  @IsOptional()
  @IsBoolean()
  prorate?: boolean;
}

export class UpdatePaygDto {
  @IsBoolean()
  paygEnabled!: boolean;

  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(10_000_000)
  paygSpendingCapCents?: number;
}

export class UpdateBillingProfileDto {
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  billingEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  companyName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  taxId?: string;
}

export class AdminAdjustCreditsDto {
  @IsInt()
  @Min(-100_000)
  @Max(100_000)
  creditsDelta!: number;

  @IsString()
  @MinLength(3)
  @MaxLength(240)
  reason!: string;
}

import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsHexColor,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type { OrgMemberRole, ProjectStatus } from '../../../database/entities/identity.entities';

export class CreateWorkspaceDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name: string;
}

export class UpdateWorkspaceDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsUUID()
  defaultBrandKitId?: string;

  @IsOptional()
  @IsBoolean()
  paygEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(10_000_000)
  paygSpendingCapCents?: number;
}

export class AddMemberDto {
  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsEnum(['admin', 'editor', 'viewer'])
  role: Exclude<OrgMemberRole, 'owner'>;
}

export class UpdateMemberRoleDto {
  @IsEnum(['owner', 'admin', 'editor', 'viewer'])
  role: OrgMemberRole;
}

export class CreateProjectDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsUUID()
  defaultBrandKitId?: string;
}

export class UpdateProjectDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsUUID()
  defaultBrandKitId?: string;

  @IsOptional()
  @IsEnum(['active', 'archived'])
  status?: ProjectStatus;
}

export class CreateBrandKitDto {
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name: string;

  @IsString()
  @MinLength(2)
  @MaxLength(255)
  domain: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  industry?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @MaxLength(1024)
  logoUrl?: string;

  @IsOptional()
  @IsHexColor()
  primaryColor?: string;

  @IsOptional()
  @IsHexColor()
  secondaryColor?: string;

  @IsOptional()
  @IsHexColor()
  badgeTint?: string;

  @IsOptional()
  @IsHexColor()
  canvasColor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  font?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  tagline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  voiceTone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  guidelines?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  previewHeadline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  previewBody?: string;
}

export class UpdateBrandKitDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  domain?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  industry?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @MaxLength(1024)
  logoUrl?: string;

  @IsOptional()
  @IsHexColor()
  primaryColor?: string;

  @IsOptional()
  @IsHexColor()
  secondaryColor?: string;

  @IsOptional()
  @IsHexColor()
  badgeTint?: string;

  @IsOptional()
  @IsHexColor()
  canvasColor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  font?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  tagline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  voiceTone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  guidelines?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  previewHeadline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  previewBody?: string;
}

export class ExtractBrandKitDto {
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(1024)
  url: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;
}

export class CreateProductDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name: string;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  brand: string;

  @IsOptional()
  @IsUUID()
  brandKitId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  priceDisplay?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceCents?: number;

  @IsOptional()
  @IsString()
  @MaxLength(8)
  currency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  category?: string;

  @IsOptional()
  @IsBoolean()
  inStock?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @MaxLength(1024)
  imageUrl?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @MaxLength(1024)
  productUrl?: string;
}

export class UpdateProductDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  brand?: string;

  @IsOptional()
  @IsUUID()
  brandKitId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  priceDisplay?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceCents?: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  category?: string;

  @IsOptional()
  @IsBoolean()
  inStock?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @MaxLength(1024)
  imageUrl?: string;
}

export class ImportProductUrlDto {
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(1024)
  url: string;

  @IsOptional()
  @IsUUID()
  brandKitId?: string;
}

export class ConnectShopifyDto {
  @IsString()
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, {
    message: 'shopifyDomain must be a valid domain (e.g. your-store.myshopify.com)',
  })
  @MaxLength(255)
  shopifyDomain: string;

  @IsString()
  @MinLength(8)
  @MaxLength(512)
  accessToken: string;

  @IsOptional()
  @IsBoolean()
  verifyConnection?: boolean;
}

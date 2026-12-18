import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { canManageOrgRole } from '../../common/auth/rbac.util';
import { decryptSecret, encryptSecret } from '../../common/security/crypto.util';
import { safeFetch, validateExternalUrl } from '../../common/security/ssrf.util';
import type { AuthConfig } from '../../config/configuration';
import { BrandKitEntity, ProductEntity } from '../../database/entities/brand-commerce.entities';
import {
  OrganizationEntity,
  OrganizationMemberEntity,
  ProjectEntity,
  UserEntity,
  type OrgMemberRole,
} from '../../database/entities/identity.entities';
import { buildWorkspaceSlug } from '../auth/auth.service';
import type {
  AddMemberDto,
  ConnectShopifyDto,
  CreateBrandKitDto,
  CreateProductDto,
  CreateProjectDto,
  CreateWorkspaceDto,
  ExtractBrandKitDto,
  ImportProductUrlDto,
  UpdateBrandKitDto,
  UpdateMemberRoleDto,
  UpdateProductDto,
  UpdateProjectDto,
  UpdateWorkspaceDto,
} from './dto/workspaces.dto';
import {
  extractBrandMetadataFromHtml,
  extractProductMetadataFromHtml,
} from './html-metadata.util';

export interface SanitizedOrganization {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  creditBalance: number;
  paygEnabled: boolean;
  paygSpendingCapCents: number;
  defaultBrandKitId: string | null;
  shopifyDomain: string | null;
  shopifyConnected: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function sanitizeOrganization(org: OrganizationEntity): SanitizedOrganization {
  return {
    id: org.id,
    name: org.name,
    slug: org.slug,
    ownerId: org.ownerId,
    creditBalance: org.creditBalance,
    paygEnabled: org.paygEnabled,
    paygSpendingCapCents: org.paygSpendingCapCents,
    defaultBrandKitId: org.defaultBrandKitId,
    shopifyDomain: org.shopifyDomain,
    shopifyConnected: Boolean(org.shopifyDomain && org.shopifyAccessTokenEnc),
    createdAt: org.createdAt,
    updatedAt: org.updatedAt,
  };
}

interface ShopifyProductPayload {
  id: number | string;
  title?: string;
  vendor?: string;
  body_html?: string;
  product_type?: string;
  handle?: string;
  variants?: Array<{ price?: string; inventory_quantity?: number }>;
  image?: { src?: string };
  images?: Array<{ src?: string }>;
}

@Injectable()
export class WorkspacesService {
  private readonly authConfig: AuthConfig;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(OrganizationEntity)
    private readonly orgRepo: Repository<OrganizationEntity>,
    @InjectRepository(OrganizationMemberEntity)
    private readonly memberRepo: Repository<OrganizationMemberEntity>,
    @InjectRepository(ProjectEntity)
    private readonly projectRepo: Repository<ProjectEntity>,
    @InjectRepository(BrandKitEntity)
    private readonly brandKitRepo: Repository<BrandKitEntity>,
    @InjectRepository(ProductEntity)
    private readonly productRepo: Repository<ProductEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    configService: ConfigService,
  ) {
    this.authConfig = configService.getOrThrow<AuthConfig>('auth');
  }

  async listWorkspacesForUser(userId: string) {
    const memberships = await this.memberRepo.find({
      where: { userId },
      relations: { organization: true },
      order: { createdAt: 'ASC' },
    });

    return memberships
      .filter((m) => m.organization && !m.organization.deletedAt)
      .map((m) => ({
        ...sanitizeOrganization(m.organization),
        role: m.role,
      }));
  }

  async createWorkspace(userId: string, dto: CreateWorkspaceDto) {
    return this.dataSource.transaction(async (manager) => {
      const oRepo = manager.getRepository(OrganizationEntity);
      const mRepo = manager.getRepository(OrganizationMemberEntity);
      const pRepo = manager.getRepository(ProjectEntity);

      const org = oRepo.create({
        name: dto.name.trim(),
        slug: buildWorkspaceSlug(dto.name),
        ownerId: userId,
        creditBalance: 0,
        paygEnabled: false,
        paygSpendingCapCents: 50000,
        createdBy: userId,
        updatedBy: userId,
      });
      await oRepo.save(org);

      await mRepo.save(
        mRepo.create({
          organizationId: org.id,
          userId,
          role: 'owner',
          joinedAt: new Date(),
          createdBy: userId,
          updatedBy: userId,
        }),
      );

      await pRepo.save(
        pRepo.create({
          organizationId: org.id,
          name: 'Default Campaign',
          slug: 'default',
          status: 'active',
          createdBy: userId,
          updatedBy: userId,
        }),
      );

      return { ...sanitizeOrganization(org), role: 'owner' as OrgMemberRole };
    });
  }

  async getWorkspace(orgId: string, actorRole: OrgMemberRole) {
    const org = await this.findOrgOrThrow(orgId);
    return { ...sanitizeOrganization(org), role: actorRole };
  }

  async updateWorkspace(orgId: string, userId: string, dto: UpdateWorkspaceDto) {
    const org = await this.findOrgOrThrow(orgId);
    if (dto.name !== undefined) org.name = dto.name.trim();
    if (dto.defaultBrandKitId !== undefined) {
      const kit = await this.brandKitRepo.findOne({
        where: { id: dto.defaultBrandKitId, organizationId: orgId },
      });
      if (!kit) throw new NotFoundException('Brand kit not found in this workspace.');
      org.defaultBrandKitId = kit.id;
    }
    if (dto.paygEnabled !== undefined) org.paygEnabled = dto.paygEnabled;
    if (dto.paygSpendingCapCents !== undefined) org.paygSpendingCapCents = dto.paygSpendingCapCents;
    org.updatedBy = userId;

    await this.orgRepo.save(org);
    return sanitizeOrganization(org);
  }

  // --- Members ---

  async listMembers(orgId: string) {
    const members = await this.memberRepo.find({
      where: { organizationId: orgId },
      relations: { user: true },
      order: { createdAt: 'ASC' },
    });

    return members.map((m) => ({
      id: m.id,
      userId: m.userId,
      role: m.role,
      joinedAt: m.joinedAt,
      user: m.user
        ? {
            id: m.user.id,
            email: m.user.email,
            fullName: m.user.fullName,
            avatarUrl: m.user.avatarUrl,
          }
        : null,
    }));
  }

  async addMember(orgId: string, actorId: string, actorRole: OrgMemberRole, dto: AddMemberDto) {
    if (!canManageOrgRole(actorRole, dto.role)) {
      throw new ForbiddenException('You cannot assign a role higher than or equal to owner.');
    }

    const email = dto.email.trim().toLowerCase();
    const targetUser = await this.userRepo.findOne({ where: { email } });
    if (!targetUser || !targetUser.isActive) {
      throw new NotFoundException('No active user account found with that email.');
    }

    const existing = await this.memberRepo.findOne({
      where: { organizationId: orgId, userId: targetUser.id },
    });
    if (existing) {
      throw new ConflictException('User is already a member of this workspace.');
    }

    const member = this.memberRepo.create({
      organizationId: orgId,
      userId: targetUser.id,
      role: dto.role,
      invitedBy: actorId,
      joinedAt: new Date(),
      createdBy: actorId,
      updatedBy: actorId,
    });
    await this.memberRepo.save(member);

    return {
      id: member.id,
      userId: targetUser.id,
      role: member.role,
      joinedAt: member.joinedAt,
      user: {
        id: targetUser.id,
        email: targetUser.email,
        fullName: targetUser.fullName,
        avatarUrl: targetUser.avatarUrl,
      },
    };
  }

  async updateMemberRole(
    orgId: string,
    memberId: string,
    actorId: string,
    actorRole: OrgMemberRole,
    dto: UpdateMemberRoleDto,
  ) {
    const member = await this.memberRepo.findOne({ where: { id: memberId, organizationId: orgId } });
    if (!member) {
      throw new NotFoundException('Workspace member not found.');
    }

    if (!canManageOrgRole(actorRole, member.role) || !canManageOrgRole(actorRole, dto.role)) {
      throw new ForbiddenException('Insufficient role permissions to change this member role.');
    }

    if (member.role === 'owner' && dto.role !== 'owner') {
      const ownerCount = await this.memberRepo.count({
        where: { organizationId: orgId, role: 'owner' },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException('Workspace must retain at least one owner.');
      }
    }

    member.role = dto.role;
    member.updatedBy = actorId;
    await this.memberRepo.save(member);
    return { id: member.id, userId: member.userId, role: member.role };
  }

  async removeMember(orgId: string, memberId: string, actorRole: OrgMemberRole) {
    const member = await this.memberRepo.findOne({ where: { id: memberId, organizationId: orgId } });
    if (!member) {
      throw new NotFoundException('Workspace member not found.');
    }

    if (!canManageOrgRole(actorRole, member.role)) {
      throw new ForbiddenException('Insufficient role permissions to remove this member.');
    }

    if (member.role === 'owner') {
      const ownerCount = await this.memberRepo.count({
        where: { organizationId: orgId, role: 'owner' },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException('Cannot remove the sole owner of a workspace.');
      }
    }

    await this.memberRepo.remove(member);
    return { success: true };
  }

  // --- Projects ---

  async listProjects(orgId: string) {
    return this.projectRepo.find({
      where: { organizationId: orgId },
      order: { createdAt: 'ASC' },
    });
  }

  async createProject(orgId: string, userId: string, dto: CreateProjectDto) {
    if (dto.defaultBrandKitId) {
      await this.assertBrandKitBelongsToOrg(orgId, dto.defaultBrandKitId);
    }

    const project = this.projectRepo.create({
      organizationId: orgId,
      name: dto.name.trim(),
      slug: buildWorkspaceSlug(dto.name),
      description: dto.description?.trim() ?? null,
      defaultBrandKitId: dto.defaultBrandKitId ?? null,
      status: 'active',
      createdBy: userId,
      updatedBy: userId,
    });
    return this.projectRepo.save(project);
  }

  async updateProject(orgId: string, projectId: string, userId: string, dto: UpdateProjectDto) {
    const project = await this.projectRepo.findOne({ where: { id: projectId, organizationId: orgId } });
    if (!project) throw new NotFoundException('Project not found.');

    if (dto.defaultBrandKitId !== undefined && dto.defaultBrandKitId !== null) {
      await this.assertBrandKitBelongsToOrg(orgId, dto.defaultBrandKitId);
    }

    if (dto.name !== undefined) project.name = dto.name.trim();
    if (dto.description !== undefined) project.description = dto.description.trim() || null;
    if (dto.defaultBrandKitId !== undefined) project.defaultBrandKitId = dto.defaultBrandKitId;
    if (dto.status !== undefined) project.status = dto.status;
    project.updatedBy = userId;

    return this.projectRepo.save(project);
  }

  async deleteProject(orgId: string, projectId: string) {
    const project = await this.projectRepo.findOne({ where: { id: projectId, organizationId: orgId } });
    if (!project) throw new NotFoundException('Project not found.');
    await this.projectRepo.softRemove(project);
    return { success: true };
  }

  // --- Brand Kits ---

  async listBrandKits(orgId: string) {
    return this.brandKitRepo.find({
      where: { organizationId: orgId },
      order: { createdAt: 'DESC' },
    });
  }

  async createBrandKit(orgId: string, userId: string, dto: CreateBrandKitDto) {
    if (dto.projectId) {
      await this.assertProjectBelongsToOrg(orgId, dto.projectId);
    }

    let validatedLogoUrl: string | null = null;
    if (dto.logoUrl?.trim()) {
      validatedLogoUrl = (
        await validateExternalUrl(dto.logoUrl.trim(), { httpsOnly: true })
      ).toString();
    }

    const kit = this.brandKitRepo.create({
      organizationId: orgId,
      projectId: dto.projectId ?? null,
      name: dto.name.trim(),
      domain: dto.domain.trim().toLowerCase(),
      industry: dto.industry?.trim() ?? 'E-Commerce',
      logoUrl: validatedLogoUrl,
      primaryColor: dto.primaryColor ?? '#141414',
      secondaryColor: dto.secondaryColor ?? '#EB6308',
      badgeTint: dto.badgeTint ?? '#FFE27A',
      canvasColor: dto.canvasColor ?? '#FAF8F4',
      font: dto.font?.trim() ?? 'Bricolage Grotesque',
      tagline: dto.tagline?.trim() ?? '',
      voiceTone: dto.voiceTone?.trim() ?? 'Direct & Plain-Spoken',
      guidelines: dto.guidelines?.trim() ?? null,
      previewHeadline: dto.previewHeadline?.trim() ?? dto.tagline?.trim() ?? dto.name.trim(),
      previewBody: dto.previewBody?.trim() ?? null,
      createdBy: userId,
      updatedBy: userId,
    });
    return this.brandKitRepo.save(kit);
  }

  async extractBrandKitFromUrl(orgId: string, userId: string, dto: ExtractBrandKitDto) {
    if (dto.projectId) {
      await this.assertProjectBelongsToOrg(orgId, dto.projectId);
    }

    const validatedSourceUrl = (
      await validateExternalUrl(dto.url, { httpsOnly: true })
    ).toString();

    const response = await safeFetch(validatedSourceUrl, {
      httpsOnly: true,
      timeoutMs: 8000,
      headers: {
        'User-Agent': 'AdCrexBrandExtractor/1.0',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!response.ok) {
      throw new BadRequestException(`Failed to fetch brand website (HTTP ${response.status}).`);
    }

    const html = (await response.text()).slice(0, 512_000);
    const meta = extractBrandMetadataFromHtml(html, validatedSourceUrl);
    const safeLogoUrl = meta.logoUrl
      ? await validateExternalUrl(meta.logoUrl, { httpsOnly: true })
          .then((u) => u.toString())
          .catch(() => null)
      : null;

    const kit = this.brandKitRepo.create({
      organizationId: orgId,
      projectId: dto.projectId ?? null,
      name: meta.name,
      domain: meta.domain,
      industry: 'E-Commerce',
      logoUrl: safeLogoUrl,
      primaryColor: meta.primaryColor,
      secondaryColor: meta.secondaryColor,
      badgeTint: '#FFE27A',
      canvasColor: '#FAF8F4',
      font: 'Bricolage Grotesque',
      tagline: meta.tagline,
      voiceTone: 'Direct & Plain-Spoken',
      guidelines: meta.description,
      previewHeadline: meta.tagline,
      previewBody: meta.description,
      extractedSourceUrl: validatedSourceUrl,
      createdBy: userId,
      updatedBy: userId,
    });

    return this.brandKitRepo.save(kit);
  }

  async updateBrandKit(orgId: string, brandKitId: string, userId: string, dto: UpdateBrandKitDto) {
    const kit = await this.brandKitRepo.findOne({
      where: { id: brandKitId, organizationId: orgId },
    });
    if (!kit) throw new NotFoundException('Brand kit not found.');

    let validatedLogoUrl: string | undefined;
    if (dto.logoUrl !== undefined) {
      validatedLogoUrl = dto.logoUrl.trim()
        ? (await validateExternalUrl(dto.logoUrl.trim(), { httpsOnly: true })).toString()
        : undefined;
    }

    Object.assign(kit, {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.domain !== undefined ? { domain: dto.domain.trim().toLowerCase() } : {}),
      ...(dto.industry !== undefined ? { industry: dto.industry.trim() } : {}),
      ...(dto.logoUrl !== undefined ? { logoUrl: validatedLogoUrl ?? null } : {}),
      ...(dto.primaryColor !== undefined ? { primaryColor: dto.primaryColor } : {}),
      ...(dto.secondaryColor !== undefined ? { secondaryColor: dto.secondaryColor } : {}),
      ...(dto.badgeTint !== undefined ? { badgeTint: dto.badgeTint } : {}),
      ...(dto.canvasColor !== undefined ? { canvasColor: dto.canvasColor } : {}),
      ...(dto.font !== undefined ? { font: dto.font.trim() } : {}),
      ...(dto.tagline !== undefined ? { tagline: dto.tagline.trim() } : {}),
      ...(dto.voiceTone !== undefined ? { voiceTone: dto.voiceTone.trim() } : {}),
      ...(dto.guidelines !== undefined ? { guidelines: dto.guidelines.trim() } : {}),
      ...(dto.previewHeadline !== undefined ? { previewHeadline: dto.previewHeadline.trim() } : {}),
      ...(dto.previewBody !== undefined ? { previewBody: dto.previewBody.trim() } : {}),
      updatedBy: userId,
    });

    return this.brandKitRepo.save(kit);
  }

  async deleteBrandKit(orgId: string, brandKitId: string) {
    const kit = await this.brandKitRepo.findOne({
      where: { id: brandKitId, organizationId: orgId },
    });
    if (!kit) throw new NotFoundException('Brand kit not found.');
    await this.brandKitRepo.softRemove(kit);
    return { success: true };
  }

  // --- Products ---

  async listProducts(orgId: string, filters?: { brandKitId?: string; category?: string }) {
    const qb = this.productRepo
      .createQueryBuilder('product')
      .where('product.organization_id = :orgId', { orgId })
      .andWhere('product.deleted_at IS NULL')
      .orderBy('product.created_at', 'DESC');

    if (filters?.brandKitId) {
      qb.andWhere('product.brand_kit_id = :brandKitId', { brandKitId: filters.brandKitId });
    }
    if (filters?.category) {
      qb.andWhere('product.category = :category', { category: filters.category });
    }

    return qb.getMany();
  }

  async createProduct(orgId: string, userId: string, dto: CreateProductDto) {
    if (dto.brandKitId) {
      await this.assertBrandKitBelongsToOrg(orgId, dto.brandKitId);
    }

    const safeImageUrl = dto.imageUrl?.trim()
      ? (await validateExternalUrl(dto.imageUrl.trim(), { httpsOnly: true })).toString()
      : null;
    const safeProductUrl = dto.productUrl?.trim()
      ? (await validateExternalUrl(dto.productUrl.trim(), { httpsOnly: true })).toString()
      : null;

    const product = this.productRepo.create({
      organizationId: orgId,
      brandKitId: dto.brandKitId ?? null,
      name: dto.name.trim(),
      brand: dto.brand.trim(),
      priceDisplay: dto.priceDisplay ?? '$0',
      priceCents: dto.priceCents ?? 0,
      currency: (dto.currency ?? 'USD').toUpperCase(),
      category: dto.category?.trim() ?? 'General',
      source: 'Manual',
      inStock: dto.inStock ?? true,
      description: dto.description?.trim() ?? null,
      imageUrl: safeImageUrl,
      productUrl: safeProductUrl,
      createdBy: userId,
      updatedBy: userId,
    });
    return this.productRepo.save(product);
  }

  async importProductFromUrl(orgId: string, userId: string, dto: ImportProductUrlDto) {
    if (dto.brandKitId) {
      await this.assertBrandKitBelongsToOrg(orgId, dto.brandKitId);
    }

    const validatedProductUrl = (
      await validateExternalUrl(dto.url, { httpsOnly: true })
    ).toString();

    const response = await safeFetch(validatedProductUrl, {
      httpsOnly: true,
      timeoutMs: 8000,
      headers: {
        'User-Agent': 'AdCrexProductImporter/1.0',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!response.ok) {
      throw new BadRequestException(`Failed to fetch product page (HTTP ${response.status}).`);
    }

    const html = (await response.text()).slice(0, 512_000);
    const meta = extractProductMetadataFromHtml(html, validatedProductUrl);
    const safeImageUrl = meta.imageUrl
      ? await validateExternalUrl(meta.imageUrl, { httpsOnly: true })
          .then((u) => u.toString())
          .catch(() => null)
      : null;

    const product = this.productRepo.create({
      organizationId: orgId,
      brandKitId: dto.brandKitId ?? null,
      name: meta.name,
      brand: meta.brand,
      priceDisplay: meta.priceDisplay,
      priceCents: meta.priceCents,
      currency: meta.currency,
      category: 'General',
      source: 'URL Import',
      inStock: true,
      description: meta.description || null,
      imageUrl: safeImageUrl,
      productUrl: validatedProductUrl,
      createdBy: userId,
      updatedBy: userId,
    });

    return this.productRepo.save(product);
  }

  async updateProduct(orgId: string, productId: string, userId: string, dto: UpdateProductDto) {
    const product = await this.productRepo.findOne({
      where: { id: productId, organizationId: orgId },
    });
    if (!product) throw new NotFoundException('Product not found.');

    if (dto.brandKitId !== undefined && dto.brandKitId !== null) {
      await this.assertBrandKitBelongsToOrg(orgId, dto.brandKitId);
    }

    if (dto.name !== undefined) product.name = dto.name.trim();
    if (dto.brand !== undefined) product.brand = dto.brand.trim();
    if (dto.brandKitId !== undefined) product.brandKitId = dto.brandKitId;
    if (dto.priceDisplay !== undefined) product.priceDisplay = dto.priceDisplay;
    if (dto.priceCents !== undefined) product.priceCents = dto.priceCents;
    if (dto.category !== undefined) product.category = dto.category.trim();
    if (dto.inStock !== undefined) product.inStock = dto.inStock;
    if (dto.description !== undefined) product.description = dto.description.trim() || null;
    if (dto.imageUrl !== undefined) {
      product.imageUrl = dto.imageUrl.trim()
        ? (await validateExternalUrl(dto.imageUrl.trim(), { httpsOnly: true })).toString()
        : null;
    }
    product.updatedBy = userId;

    return this.productRepo.save(product);
  }

  async deleteProduct(orgId: string, productId: string) {
    const product = await this.productRepo.findOne({
      where: { id: productId, organizationId: orgId },
    });
    if (!product) throw new NotFoundException('Product not found.');
    await this.productRepo.softRemove(product);
    return { success: true };
  }

  // --- Shopify Integration ---

  async connectShopify(orgId: string, userId: string, dto: ConnectShopifyDto) {
    const org = await this.findOrgOrThrow(orgId);
    const normalizedDomain = dto.shopifyDomain.trim().toLowerCase();

    const existingOwner = await this.orgRepo.findOne({
      where: { shopifyDomain: normalizedDomain },
    });
    if (existingOwner && existingOwner.id !== orgId) {
      throw new ConflictException(
        'This Shopify domain is already connected to another workspace.',
      );
    }

    // Enforce HTTPS + non-private DNS check against SSRF
    const shopUrl = await validateExternalUrl(`https://${normalizedDomain}`, {
      httpsOnly: true,
    });

    if (dto.verifyConnection) {
      const verifyUrl = new URL('/admin/api/2024-10/shop.json', shopUrl).toString();
      const res = await safeFetch(verifyUrl, {
        httpsOnly: true,
        timeoutMs: 8000,
        headers: {
          'X-Shopify-Access-Token': dto.accessToken.trim(),
          Accept: 'application/json',
        },
      });
      if (!res.ok) {
        throw new BadRequestException(
          `Shopify credential check failed with HTTP ${res.status}.`,
        );
      }
    }

    org.shopifyDomain = normalizedDomain;
    org.shopifyAccessTokenEnc = encryptSecret(
      dto.accessToken.trim(),
      this.authConfig.tokenEncryptionKey,
    );
    org.updatedBy = userId;
    await this.orgRepo.save(org);

    return sanitizeOrganization(org);
  }

  async disconnectShopify(orgId: string, userId: string) {
    const org = await this.findOrgOrThrow(orgId);
    org.shopifyDomain = null;
    org.shopifyAccessTokenEnc = null;
    org.updatedBy = userId;
    await this.orgRepo.save(org);
    return sanitizeOrganization(org);
  }

  async syncShopifyProducts(orgId: string, userId: string) {
    const org = await this.findOrgOrThrow(orgId);
    if (!org.shopifyDomain || !org.shopifyAccessTokenEnc) {
      throw new BadRequestException('Shopify storefront is not connected for this workspace.');
    }

    const accessToken = decryptSecret(
      org.shopifyAccessTokenEnc,
      this.authConfig.tokenEncryptionKey,
    );

    const apiUrl = `https://${org.shopifyDomain}/admin/api/2024-10/products.json?limit=50`;
    const res = await safeFetch(apiUrl, {
      httpsOnly: true,
      timeoutMs: 12000,
      headers: {
        'X-Shopify-Access-Token': accessToken,
        Accept: 'application/json',
      },
    });

    if (!res.ok) {
      throw new BadRequestException(`Shopify product sync failed (HTTP ${res.status}).`);
    }

    const payload = (await res.json()) as { products?: ShopifyProductPayload[] };
    const remoteProducts = payload.products ?? [];

    let createdCount = 0;
    let updatedCount = 0;
    const savedProducts: ProductEntity[] = [];

    for (const item of remoteProducts) {
      const externalId = String(item.id);
      const firstVariant = item.variants?.[0];
      const rawPrice = Number.parseFloat(firstVariant?.price ?? '0');
      const priceCents = Number.isFinite(rawPrice) ? Math.round(rawPrice * 100) : 0;
      const priceDisplay = `$${(priceCents / 100).toFixed(2).replace(/\.00$/, '')}`;
      const inStock =
        typeof firstVariant?.inventory_quantity === 'number'
          ? firstVariant.inventory_quantity > 0
          : true;
      const rawImageUrl = item.image?.src ?? item.images?.[0]?.src ?? null;
      const imageUrl = rawImageUrl
        ? await validateExternalUrl(rawImageUrl, { httpsOnly: true })
            .then((u) => u.toString())
            .catch(() => null)
        : null;
      const cleanDescription = item.body_html
        ? item.body_html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 2000)
        : null;

      let existing = await this.productRepo.findOne({
        where: { organizationId: orgId, externalId },
      });

      if (!existing) {
        existing = this.productRepo.create({
          organizationId: orgId,
          externalId,
          name: (item.title ?? 'Shopify Product').slice(0, 200),
          brand: (item.vendor ?? org.name).slice(0, 160),
          priceDisplay,
          priceCents,
          currency: 'USD',
          category: (item.product_type || 'General').slice(0, 80),
          source: 'Shopify',
          inStock,
          description: cleanDescription,
          imageUrl,
          productUrl: item.handle
            ? `https://${org.shopifyDomain}/products/${item.handle}`
            : `https://${org.shopifyDomain}`,
          createdBy: userId,
          updatedBy: userId,
        });
        createdCount += 1;
      } else {
        existing.name = (item.title ?? existing.name).slice(0, 200);
        existing.brand = (item.vendor ?? existing.brand).slice(0, 160);
        existing.priceDisplay = priceDisplay;
        existing.priceCents = priceCents;
        existing.inStock = inStock;
        existing.description = cleanDescription;
        existing.imageUrl = imageUrl;
        existing.updatedBy = userId;
        updatedCount += 1;
      }

      savedProducts.push(await this.productRepo.save(existing));
    }

    return {
      syncedCount: savedProducts.length,
      createdCount,
      updatedCount,
      products: savedProducts,
    };
  }

  private async assertProjectBelongsToOrg(orgId: string, projectId: string): Promise<void> {
    const project = await this.projectRepo.findOne({
      where: { id: projectId, organizationId: orgId },
    });
    if (!project) {
      throw new NotFoundException('Project not found in this workspace.');
    }
  }

  private async assertBrandKitBelongsToOrg(orgId: string, brandKitId: string): Promise<void> {
    const kit = await this.brandKitRepo.findOne({
      where: { id: brandKitId, organizationId: orgId },
    });
    if (!kit) {
      throw new NotFoundException('Brand kit not found in this workspace.');
    }
  }

  private async findOrgOrThrow(orgId: string): Promise<OrganizationEntity> {
    const org = await this.orgRepo.findOne({ where: { id: orgId } });
    if (!org) throw new NotFoundException('Workspace not found.');
    return org;
  }
}

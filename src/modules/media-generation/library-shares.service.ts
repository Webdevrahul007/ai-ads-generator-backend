import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { hashPassword, verifyPassword } from '../../common/security/crypto.util';
import { validateExternalUrl } from '../../common/security/ssrf.util';
import {
  LibraryItemEntity,
  PublicShareEntity,
} from '../../database/entities/media-generation.entities';
import { GenerationQuotaService } from './generation-quota.service';
import type {
  CreateLibraryItemDto,
  CreatePublicShareDto,
  UpdateLibraryItemDto,
} from './dto/media-generation.dto';
import { buildShareSlug, sanitizeSvgCanvasLayers } from './studio-helpers.util';

@Injectable()
export class LibrarySharesService {
  constructor(
    @InjectRepository(LibraryItemEntity)
    private readonly libraryRepo: Repository<LibraryItemEntity>,
    @InjectRepository(PublicShareEntity)
    private readonly shareRepo: Repository<PublicShareEntity>,
    private readonly quotaService: GenerationQuotaService,
  ) {}

  // --- Library ---

  async listLibraryItems(
    organizationId: string,
    filters?: { itemType?: string; status?: string; favoritesOnly?: boolean; projectId?: string },
  ) {
    const qb = this.libraryRepo
      .createQueryBuilder('item')
      .where('item.organization_id = :organizationId', { organizationId })
      .andWhere('item.deleted_at IS NULL')
      .orderBy('item.created_at', 'DESC')
      .take(100);

    if (filters?.itemType) {
      qb.andWhere('item.item_type = :itemType', { itemType: filters.itemType });
    }
    if (filters?.status) {
      qb.andWhere('item.status = :status', { status: filters.status });
    }
    if (filters?.favoritesOnly) {
      qb.andWhere('item.is_favorite = :fav', { fav: true });
    }
    if (filters?.projectId) {
      qb.andWhere('item.project_id = :projectId', { projectId: filters.projectId });
    }

    return qb.getMany();
  }

  async createLibraryItem(organizationId: string, userId: string, dto: CreateLibraryItemDto) {
    await this.quotaService.assertWorkspaceForeignKeys(organizationId, {
      projectId: dto.projectId,
      brandKitId: dto.brandKitId,
      generationJobId: dto.generationJobId,
      assetId: dto.assetId,
    });

    const canvasLayers = dto.canvasLayersJson
      ? (sanitizeSvgCanvasLayers(dto.canvasLayersJson) as unknown as Record<string, unknown>[])
      : null;

    const safeThumbnailUrl = dto.thumbnailUrl?.trim()
      ? (await validateExternalUrl(dto.thumbnailUrl.trim(), { httpsOnly: true })).toString()
      : null;
    const safeMediaUrl = dto.mediaUrl?.trim()
      ? (await validateExternalUrl(dto.mediaUrl.trim(), { httpsOnly: true })).toString()
      : null;

    const item = this.libraryRepo.create({
      organizationId,
      projectId: dto.projectId ?? null,
      userId,
      brandKitId: dto.brandKitId ?? null,
      generationJobId: dto.generationJobId ?? null,
      assetId: dto.assetId ?? null,
      itemType: dto.itemType,
      title: dto.title.trim(),
      brandName: dto.brandName.trim(),
      channel: dto.channel?.trim() ?? 'TikTok & Reels',
      aspectRatio: dto.aspectRatio ?? '9:16',
      badgeLabel: dto.badgeLabel?.trim() ?? `${dto.itemType.toUpperCase()} ${dto.aspectRatio ?? '9:16'}`,
      status: dto.status ?? 'Ready',
      durationLabel: dto.durationLabel ?? null,
      thumbnailUrl: safeThumbnailUrl,
      mediaUrl: safeMediaUrl,
      promptOrScript: dto.promptOrScript?.trim() ?? null,
      canvasLayersJson: canvasLayers,
      isFavorite: false,
      createdBy: userId,
      updatedBy: userId,
    });

    return this.libraryRepo.save(item);
  }

  async getLibraryItem(organizationId: string, itemId: string) {
    const item = await this.libraryRepo.findOne({ where: { id: itemId, organizationId } });
    if (!item) throw new NotFoundException('Library item not found.');
    return item;
  }

  async updateLibraryItem(
    organizationId: string,
    itemId: string,
    userId: string,
    dto: UpdateLibraryItemDto,
  ) {
    const item = await this.getLibraryItem(organizationId, itemId);
    if (dto.title !== undefined) item.title = dto.title.trim();
    if (dto.channel !== undefined) item.channel = dto.channel.trim();
    if (dto.status !== undefined) item.status = dto.status;
    if (dto.isFavorite !== undefined) item.isFavorite = dto.isFavorite;
    if (dto.canvasLayersJson !== undefined) {
      item.canvasLayersJson = sanitizeSvgCanvasLayers(
        dto.canvasLayersJson,
      ) as unknown as Record<string, unknown>[];
    }
    item.updatedBy = userId;
    return this.libraryRepo.save(item);
  }

  async duplicateLibraryItem(organizationId: string, itemId: string, userId: string) {
    const source = await this.getLibraryItem(organizationId, itemId);
    const copy = this.libraryRepo.create({
      organizationId,
      projectId: source.projectId,
      userId,
      brandKitId: source.brandKitId,
      generationJobId: source.generationJobId,
      assetId: source.assetId,
      itemType: source.itemType,
      title: `${source.title} (Remix)`.slice(0, 200),
      brandName: source.brandName,
      channel: source.channel,
      aspectRatio: source.aspectRatio,
      badgeLabel: source.badgeLabel,
      status: 'Draft',
      durationLabel: source.durationLabel,
      thumbnailUrl: source.thumbnailUrl,
      mediaUrl: source.mediaUrl,
      promptOrScript: source.promptOrScript,
      canvasLayersJson: source.canvasLayersJson,
      isFavorite: false,
      createdBy: userId,
      updatedBy: userId,
    });
    return this.libraryRepo.save(copy);
  }

  async deleteLibraryItem(organizationId: string, itemId: string) {
    const item = await this.getLibraryItem(organizationId, itemId);
    await this.libraryRepo.softRemove(item);
    return { success: true };
  }

  // --- Public Shares ---

  async listShares(organizationId: string) {
    const rows = await this.shareRepo.find({
      where: { organizationId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
    return rows.map((row) => this.sanitizeShare(row));
  }

  async createShare(organizationId: string, userId: string, dto: CreatePublicShareDto) {
    const item = await this.getLibraryItem(organizationId, dto.libraryItemId);

    let expiresAt: Date | null = null;
    if (dto.expiresAt) {
      expiresAt = new Date(dto.expiresAt);
      if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
        throw new BadRequestException('Share expiration timestamp must be in the future.');
      }
    }

    const passwordHash = dto.password ? await hashPassword(dto.password) : null;
    const share = this.shareRepo.create({
      organizationId,
      libraryItemId: item.id,
      createdByUserId: userId,
      shareSlug: buildShareSlug(),
      title: dto.title?.trim() || item.title,
      isPublic: true,
      allowRemix: dto.allowRemix ?? true,
      expiresAt,
      passwordHash,
      createdBy: userId,
      updatedBy: userId,
    });

    const saved = await this.shareRepo.save(share);
    return this.sanitizeShare(saved);
  }

  async revokeShare(organizationId: string, shareId: string) {
    const share = await this.shareRepo.findOne({ where: { id: shareId, organizationId } });
    if (!share) throw new NotFoundException('Public share link not found.');
    await this.shareRepo.softRemove(share);
    return { success: true };
  }

  async viewPublicShare(shareSlug: string, suppliedPassword?: string) {
    const share = await this.shareRepo.findOne({
      where: { shareSlug: shareSlug.trim() },
      relations: { libraryItem: true },
    });

    if (!share || !share.isPublic) {
      throw new NotFoundException('Shared creative link was not found or is no longer public.');
    }

    if (share.expiresAt && share.expiresAt.getTime() <= Date.now()) {
      throw new ForbiddenException('This shared creative link has expired.');
    }

    if (share.passwordHash) {
      if (!suppliedPassword) {
        return {
          requiresPassword: true,
          shareSlug: share.shareSlug,
          title: share.title,
        };
      }
      const valid = await verifyPassword(suppliedPassword, share.passwordHash);
      if (!valid) {
        throw new UnauthorizedException('Incorrect share link password.');
      }
    }

    share.viewCount += 1;
    await this.shareRepo.save(share);

    const safeLibraryItem =
      share.libraryItem && share.libraryItem.organizationId === share.organizationId
        ? share.libraryItem
        : null;

    return {
      requiresPassword: false,
      shareSlug: share.shareSlug,
      title: share.title,
      allowRemix: share.allowRemix,
      viewCount: share.viewCount,
      expiresAt: share.expiresAt,
      item: safeLibraryItem
        ? {
            id: safeLibraryItem.id,
            itemType: safeLibraryItem.itemType,
            title: safeLibraryItem.title,
            brandName: safeLibraryItem.brandName,
            channel: safeLibraryItem.channel,
            aspectRatio: safeLibraryItem.aspectRatio,
            badgeLabel: safeLibraryItem.badgeLabel,
            durationLabel: safeLibraryItem.durationLabel,
            thumbnailUrl: safeLibraryItem.thumbnailUrl,
            mediaUrl: safeLibraryItem.mediaUrl,
            canvasLayersJson: safeLibraryItem.canvasLayersJson,
          }
        : null,
    };
  }

  private sanitizeShare(share: PublicShareEntity) {
    return {
      id: share.id,
      organizationId: share.organizationId,
      libraryItemId: share.libraryItemId,
      shareSlug: share.shareSlug,
      title: share.title,
      isPublic: share.isPublic,
      allowRemix: share.allowRemix,
      viewCount: share.viewCount,
      expiresAt: share.expiresAt,
      passwordProtected: Boolean(share.passwordHash),
      createdAt: share.createdAt,
    };
  }
}

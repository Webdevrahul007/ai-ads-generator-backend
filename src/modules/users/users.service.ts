import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { hashPassword, verifyPassword } from '../../common/security/crypto.util';
import { validateExternalUrl } from '../../common/security/ssrf.util';
import {
  type OAuthProvider,
  UserEntity,
  UserOAuthIdentityEntity,
} from '../../database/entities/identity.entities';
import { sanitizeUser, type SanitizedUser } from '../auth/auth.service';
import type {
  ChangePasswordDto,
  UpdateNotificationPrefsDto,
  UpdateProfileDto,
} from './dto/users.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity) private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(UserOAuthIdentityEntity)
    private readonly oauthRepo: Repository<UserOAuthIdentityEntity>,
  ) {}

  async getProfile(userId: string): Promise<SanitizedUser> {
    const user = await this.findActiveUserOrThrow(userId);
    return sanitizeUser(user);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<SanitizedUser> {
    const user = await this.findActiveUserOrThrow(userId);

    if (dto.fullName !== undefined) user.fullName = dto.fullName.trim();
    if (dto.company !== undefined) user.company = dto.company.trim() || null;
    if (dto.jobRole !== undefined) user.jobRole = dto.jobRole.trim() || null;
    if (dto.defaultLanguage !== undefined) user.defaultLanguage = dto.defaultLanguage.trim();
    if (dto.timezone !== undefined) user.timezone = dto.timezone.trim();
    if (dto.avatarUrl !== undefined) {
      user.avatarUrl = dto.avatarUrl.trim()
        ? (await validateExternalUrl(dto.avatarUrl.trim(), { httpsOnly: true })).toString()
        : null;
    }
    user.updatedBy = userId;

    await this.userRepo.save(user);
    return sanitizeUser(user);
  }

  async updateNotifications(
    userId: string,
    dto: UpdateNotificationPrefsDto,
  ): Promise<SanitizedUser> {
    const user = await this.findActiveUserOrThrow(userId);
    const current = user.notificationPrefsJson ?? {
      renderComplete: true,
      weeklyDigest: true,
      competitorRadar: false,
    };

    user.notificationPrefsJson = {
      renderComplete: dto.renderComplete ?? current.renderComplete,
      weeklyDigest: dto.weeklyDigest ?? current.weeklyDigest,
      competitorRadar: dto.competitorRadar ?? current.competitorRadar,
    };
    user.updatedBy = userId;

    await this.userRepo.save(user);
    return sanitizeUser(user);
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<{ success: true }> {
    const user = await this.findActiveUserOrThrow(userId);

    if (user.passwordHash) {
      if (!dto.currentPassword) {
        throw new BadRequestException('Current password is required.');
      }
      const matches = await verifyPassword(dto.currentPassword, user.passwordHash);
      if (!matches) {
        throw new UnauthorizedException('Current password is incorrect.');
      }
    }

    user.passwordHash = await hashPassword(dto.newPassword);
    user.updatedBy = userId;
    await this.userRepo.save(user);

    return { success: true };
  }

  async listOAuthIdentities(userId: string) {
    const rows = await this.oauthRepo.find({
      where: { userId },
      order: { createdAt: 'ASC' },
    });

    return rows.map((row) => ({
      id: row.id,
      provider: row.provider,
      email: row.email,
      createdAt: row.createdAt,
    }));
  }

  async unlinkOAuthIdentity(userId: string, provider: OAuthProvider): Promise<{ success: true }> {
    const user = await this.findActiveUserOrThrow(userId);
    const identities = await this.oauthRepo.find({ where: { userId } });
    const target = identities.find((i) => i.provider === provider);
    if (!target) {
      throw new NotFoundException(`No linked "${provider}" identity found.`);
    }

    if (!user.passwordHash && identities.length <= 1) {
      throw new BadRequestException(
        'Cannot unlink your only sign-in method without first setting a password.',
      );
    }

    await this.oauthRepo.remove(target);
    return { success: true };
  }

  private async findActiveUserOrThrow(userId: string): Promise<UserEntity> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user || !user.isActive) {
      throw new NotFoundException('User not found.');
    }
    return user;
  }
}

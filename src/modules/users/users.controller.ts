import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import type { OAuthProvider } from '../../database/entities/identity.entities';
import {
  ChangePasswordDto,
  UpdateNotificationPrefsDto,
  UpdateProfileDto,
} from './dto/users.dto';
import { UsersService } from './users.service';

@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getProfile(user.id);
  }

  @Patch('me')
  updateMe(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.id, dto);
  }

  @Patch('me/notifications')
  updateNotifications(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateNotificationPrefsDto,
  ) {
    return this.usersService.updateNotifications(user.id, dto);
  }

  @Post('me/change-password')
  changePassword(@CurrentUser() user: AuthenticatedUser, @Body() dto: ChangePasswordDto) {
    return this.usersService.changePassword(user.id, dto);
  }

  @Get('me/oauth-identities')
  listOAuthIdentities(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.listOAuthIdentities(user.id);
  }

  @Delete('me/oauth-identities/:provider')
  unlinkOAuthIdentity(
    @CurrentUser() user: AuthenticatedUser,
    @Param('provider') provider: OAuthProvider,
  ) {
    return this.usersService.unlinkOAuthIdentity(user.id, provider);
  }
}

import { Body, Controller, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import { RateLimit } from '../../common/guards/rate-limit.guard';
import type { ProviderCapability } from '../../database/entities/platform-admin.entities';
import { SystemRolesGuard } from '../auth/guards/system-roles.guard';
import { ProviderRouterService } from '../providers/provider-router.service';
import { QueueManagerService } from '../queues/queue-manager.service';
import { AdminService } from './admin.service';
import {
  BootstrapAdminDto,
  UpdateFeatureFlagDto,
  UpdateProviderDto,
  UpdateUserRoleAdminDto,
  UpsertAdminSettingDto,
  UpsertProviderSettingDto,
} from './dto/admin.dto';

@ApiTags('Admin')
@ApiBearerAuth('bearer')
@Controller({ path: 'admin', version: '1' })
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly providerRouter: ProviderRouterService,
    private readonly queueManager: QueueManagerService,
  ) {}

  @Post('bootstrap')
  @RateLimit({
    limit: 5,
    windowSec: 900,
    keyPrefix: 'admin:bootstrap',
    scope: 'global',
    failClosed: true,
  })
  bootstrapFirstAdmin(@CurrentUser() user: AuthenticatedUser, @Body() dto: BootstrapAdminDto) {
    return this.adminService.bootstrapFirstAdmin(user.id, dto, user.sessionId);
  }

  @UseGuards(SystemRolesGuard)
  @Roles('admin')
  @Get('providers')
  listProviders(@Query('capability') capability?: ProviderCapability) {
    return this.adminService.listProviders(capability);
  }

  @UseGuards(SystemRolesGuard)
  @Roles('admin')
  @Get('providers/health')
  getProvidersHealth() {
    return this.providerRouter.getProviderHealthReport();
  }

  @UseGuards(SystemRolesGuard)
  @Roles('admin')
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'admin:providers:circuit-reset' })
  @Post('providers/:slug/circuit-reset')
  resetProviderCircuit(@Param('slug') slug: string) {
    return this.providerRouter.resetCircuit(slug);
  }

  @UseGuards(SystemRolesGuard)
  @Roles('admin')
  @Patch('providers/:slug')
  updateProvider(
    @Param('slug') slug: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpdateProviderDto,
  ) {
    return this.adminService.updateProvider(slug, admin.id, dto);
  }

  @UseGuards(SystemRolesGuard)
  @Roles('admin')
  @Put('providers/:slug/settings')
  upsertProviderSetting(
    @Param('slug') slug: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpsertProviderSettingDto,
  ) {
    return this.adminService.upsertProviderSetting(slug, admin.id, dto);
  }

  @UseGuards(SystemRolesGuard)
  @Roles('admin')
  @Get('queues/metrics')
  getQueueMetrics() {
    return this.queueManager.getQueueMetrics();
  }

  @UseGuards(SystemRolesGuard)
  @Roles('admin')
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'admin:queues:dlq:retry' })
  @Post('queues/dlq/:recordId/retry')
  replayDeadLetterRecord(@Param('recordId') recordId: string) {
    return this.queueManager.replayDeadLetterRecord(recordId);
  }

  @UseGuards(SystemRolesGuard)
  @Roles('admin')
  @Get('feature-flags')
  listFeatureFlags() {
    return this.adminService.listFeatureFlags();
  }

  @UseGuards(SystemRolesGuard)
  @Roles('admin')
  @Patch('feature-flags/:flagKey')
  updateFeatureFlag(
    @Param('flagKey') flagKey: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpdateFeatureFlagDto,
  ) {
    return this.adminService.updateFeatureFlag(flagKey, admin.id, dto);
  }

  @UseGuards(SystemRolesGuard)
  @Roles('admin')
  @Get('settings')
  listAdminSettings() {
    return this.adminService.listAdminSettings(false);
  }

  @UseGuards(SystemRolesGuard)
  @Roles('admin')
  @Put('settings/:settingKey')
  upsertAdminSetting(
    @Param('settingKey') settingKey: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpsertAdminSettingDto,
  ) {
    return this.adminService.upsertAdminSetting(settingKey, admin.id, dto);
  }

  @UseGuards(SystemRolesGuard)
  @Roles('admin')
  @Get('users')
  listUsers() {
    return this.adminService.listUsers();
  }

  @UseGuards(SystemRolesGuard)
  @Roles('super_admin')
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'admin:users:role' })
  @Patch('users/:userId/role')
  updateUserRole(
    @Param('userId') userId: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: UpdateUserRoleAdminDto,
  ) {
    return this.adminService.updateUserRole(userId, admin.id, dto);
  }
}

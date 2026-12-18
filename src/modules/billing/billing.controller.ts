import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser, OrgRoles, Public, Roles } from '../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import { RateLimit } from '../../common/guards/rate-limit.guard';
import { OrgAccessGuard } from '../auth/guards/org-access.guard';
import { SystemRolesGuard } from '../auth/guards/system-roles.guard';
import { BillingService } from './billing.service';
import {
  AdminAdjustCreditsDto,
  ChangePlanDto,
  CreatePortalSessionDto,
  CreateSubscriptionCheckoutDto,
  CreateTopupCheckoutDto,
  UpdateBillingProfileDto,
  UpdatePaygDto,
} from './dto/billing.dto';

@ApiTags('Billing & Credits')
@Controller({ path: 'billing', version: '1' })
export class PublicBillingCatalogController {
  constructor(private readonly billingService: BillingService) {}

  @Public()
  @RateLimit({ limit: 60, windowSec: 60, keyPrefix: 'billing:plans', scope: 'ip' })
  @Get('plans')
  getPricingCatalog() {
    return this.billingService.getPricingCatalog();
  }
}

@ApiTags('Billing & Credits')
@ApiBearerAuth('bearer')
@Controller({ path: 'workspaces/:orgId/billing', version: '1' })
@UseGuards(OrgAccessGuard)
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @OrgRoles('viewer')
  @Get()
  getOverview(@Param('orgId') orgId: string) {
    return this.billingService.getWorkspaceBillingOverview(orgId);
  }

  @OrgRoles('admin')
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'billing:checkout:subscription' })
  @Post('checkout/subscription')
  createSubscriptionCheckout(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateSubscriptionCheckoutDto,
  ) {
    return this.billingService.createSubscriptionCheckout(orgId, user, dto);
  }

  @OrgRoles('admin')
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'billing:checkout:topup' })
  @Post('checkout/topup')
  createTopupCheckout(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTopupCheckoutDto,
  ) {
    return this.billingService.createTopupCheckout(orgId, user, dto);
  }

  @OrgRoles('admin')
  @RateLimit({ limit: 20, windowSec: 60, keyPrefix: 'billing:portal' })
  @Post('portal')
  createPortalSession(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePortalSessionDto,
  ) {
    return this.billingService.createPortalSession(orgId, user, dto);
  }

  @OrgRoles('admin')
  @Post('subscription/preview-proration')
  previewPlanChange(@Param('orgId') orgId: string, @Body() dto: ChangePlanDto) {
    return this.billingService.previewPlanChange(orgId, dto);
  }

  @OrgRoles('admin')
  @RateLimit({ limit: 15, windowSec: 60, keyPrefix: 'billing:plan:change' })
  @Post('subscription/change-plan')
  changePlan(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePlanDto,
  ) {
    return this.billingService.changeSubscriptionPlan(orgId, user.id, dto);
  }

  @OrgRoles('admin')
  @RateLimit({ limit: 10, windowSec: 60, keyPrefix: 'billing:subscription:cancel' })
  @Post('subscription/cancel')
  cancelSubscription(@Param('orgId') orgId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.billingService.cancelSubscription(orgId, user.id);
  }

  @OrgRoles('admin')
  @RateLimit({ limit: 10, windowSec: 60, keyPrefix: 'billing:subscription:resume' })
  @Post('subscription/resume')
  resumeSubscription(@Param('orgId') orgId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.billingService.resumeSubscription(orgId, user.id);
  }

  @OrgRoles('admin')
  @Patch('payg')
  updatePayg(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePaygDto,
  ) {
    return this.billingService.updatePaygSettings(orgId, user.id, dto);
  }

  @OrgRoles('admin')
  @RateLimit({ limit: 15, windowSec: 60, keyPrefix: 'billing:payg:sync' })
  @Post('payg/sync')
  syncPaygMeter(@Param('orgId') orgId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.billingService.triggerPaygMeterSync(orgId, user.id);
  }

  @OrgRoles('admin')
  @Patch('profile')
  updateBillingProfile(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateBillingProfileDto,
  ) {
    return this.billingService.updateBillingProfile(orgId, user.id, dto);
  }

  @OrgRoles('viewer')
  @Get('usage')
  listUsageLogs(@Param('orgId') orgId: string, @Query('capability') capability?: string) {
    return this.billingService.listUsageLogs(orgId, capability);
  }

  @OrgRoles('viewer')
  @Get('payments')
  listPayments(@Param('orgId') orgId: string) {
    return this.billingService.listPayments(orgId);
  }

  @OrgRoles('viewer')
  @RateLimit({ limit: 30, windowSec: 60, keyPrefix: 'billing:invoice:pdf' })
  @Get('payments/:paymentId/invoice.pdf')
  async downloadInvoicePdf(
    @Param('orgId') orgId: string,
    @Param('paymentId') paymentId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { buffer, filename } = await this.billingService.generatePaymentInvoicePdf(orgId, paymentId);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.byteLength,
    });
    return new StreamableFile(buffer);
  }

  @UseGuards(SystemRolesGuard)
  @Roles('admin', 'super_admin')
  @Post('credits/adjust')
  adminAdjustCredits(
    @Param('orgId') orgId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AdminAdjustCreditsDto,
  ) {
    return this.billingService.adjustWorkspaceCreditsAdmin(orgId, user.id, dto);
  }
}

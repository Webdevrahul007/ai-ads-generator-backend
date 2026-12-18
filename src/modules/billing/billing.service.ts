import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';
import { DataSource, Repository } from 'typeorm';
import type { AuthenticatedUser } from '../../common/auth/auth.types';
import type { AppConfig } from '../../config/configuration';
import {
  PaymentHistoryEntity,
  PricingPlanEntity,
  SubscriptionEntity,
  UsageLogEntity,
} from '../../database/entities/billing.entities';
import { OrganizationEntity } from '../../database/entities/identity.entities';
import {
  AdminSettingEntity,
  FeatureFlagEntity,
} from '../../database/entities/platform-admin.entities';
import { GenerationQuotaService } from '../media-generation/generation-quota.service';
import { QueueManagerService } from '../queues/queue-manager.service';
import { type BillingSyncJobPayload, QUEUE_NAMES } from '../queues/queue.constants';
import {
  buildInvoicePdfDocument,
  calculatePaygOverageSummary,
  calculatePlanUpgradeProration,
  resolveCreditTopupPack,
  validateSafeRedirectUrl,
} from './billing-helpers.util';
import type {
  AdminAdjustCreditsDto,
  ChangePlanDto,
  CreatePortalSessionDto,
  CreateSubscriptionCheckoutDto,
  CreateTopupCheckoutDto,
  UpdateBillingProfileDto,
  UpdatePaygDto,
} from './dto/billing.dto';
import { StripeClientService } from './stripe-client.service';

@Injectable()
export class BillingService {
  private readonly appConfig: AppConfig;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(OrganizationEntity)
    private readonly orgRepo: Repository<OrganizationEntity>,
    @InjectRepository(PricingPlanEntity)
    private readonly planRepo: Repository<PricingPlanEntity>,
    @InjectRepository(SubscriptionEntity)
    private readonly subRepo: Repository<SubscriptionEntity>,
    @InjectRepository(PaymentHistoryEntity)
    private readonly paymentRepo: Repository<PaymentHistoryEntity>,
    @InjectRepository(UsageLogEntity)
    private readonly usageRepo: Repository<UsageLogEntity>,
    @InjectRepository(AdminSettingEntity)
    private readonly settingRepo: Repository<AdminSettingEntity>,
    @InjectRepository(FeatureFlagEntity)
    private readonly flagRepo: Repository<FeatureFlagEntity>,
    private readonly stripeClient: StripeClientService,
    private readonly quotaService: GenerationQuotaService,
    private readonly queueManager: QueueManagerService,
    private readonly logger: PinoLogger,
    configService: ConfigService,
  ) {
    this.logger.setContext(BillingService.name);
    this.appConfig = configService.getOrThrow<AppConfig>('app');
  }

  async getPricingCatalog() {
    const [plans, topupSetting, matrixSetting] = await Promise.all([
      this.planRepo.find({ where: { isActive: true }, order: { sortOrder: 'ASC' } }),
      this.settingRepo.findOne({ where: { settingKey: 'billing.credit_topup_packs' } }),
      this.settingRepo.findOne({ where: { settingKey: 'billing.credit_cost_matrix' } }),
    ]);

    return {
      plans,
      topupPacks: Array.isArray(topupSetting?.valueJson) ? topupSetting.valueJson : [],
      creditCostMatrix: matrixSetting?.valueJson ?? null,
      stripeConfigured: this.stripeClient.isConfigured(),
    };
  }

  async getWorkspaceBillingOverview(organizationId: string) {
    const org = await this.orgRepo.findOne({ where: { id: organizationId } });
    if (!org) throw new NotFoundException('Workspace not found.');

    const subscription = await this.subRepo.findOne({
      where: { organizationId },
      relations: { plan: true },
    });

    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);

    const mtdRaw = await this.usageRepo
      .createQueryBuilder('ul')
      .select('COALESCE(SUM(ul.billable_amount_cents), 0)', 'totalCents')
      .addSelect(
        'COALESCE(SUM(CASE WHEN ul.billable_amount_cents > 0 THEN ABS(ul.credits_delta) ELSE 0 END), 0)',
        'overageCredits',
      )
      .where('ul.organization_id = :orgId', { orgId: organizationId })
      .andWhere('ul.created_at >= :monthStart', { monthStart })
      .getRawOne<{ totalCents?: string | number; overageCredits?: string | number }>();

    const payg = calculatePaygOverageSummary({
      monthOverageCents: Number(mtdRaw?.totalCents ?? 0),
      monthOverageCredits: Number(mtdRaw?.overageCredits ?? 0),
      spendingCapCents: org.paygSpendingCapCents,
      paygEnabled: org.paygEnabled,
    });

    return {
      organizationId: org.id,
      organizationName: org.name,
      creditBalance: org.creditBalance,
      stripeCustomerId: org.stripeCustomerId,
      stripeConfigured: this.stripeClient.isConfigured(),
      payg,
      subscription: subscription
        ? {
            id: subscription.id,
            planId: subscription.planId,
            plan: subscription.plan ?? null,
            billingCycle: subscription.billingCycle,
            status: subscription.status,
            stripeSubscriptionId: subscription.stripeSubscriptionId,
            currentPeriodStart: subscription.currentPeriodStart,
            currentPeriodEnd: subscription.currentPeriodEnd,
            autoRenew: subscription.autoRenew,
            cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
            canceledAt: subscription.canceledAt,
            cardBrand: subscription.cardBrand,
            cardLast4: subscription.cardLast4,
            cardExpiry: subscription.cardExpiry,
            billingEmail: subscription.billingEmail,
            companyName: subscription.companyName,
            taxId: subscription.taxId,
          }
        : null,
    };
  }

  async createSubscriptionCheckout(
    organizationId: string,
    user: AuthenticatedUser,
    dto: CreateSubscriptionCheckoutDto,
  ) {
    const [org, plan] = await Promise.all([
      this.orgRepo.findOne({ where: { id: organizationId } }),
      this.planRepo.findOne({ where: { slug: dto.planSlug, isActive: true } }),
    ]);

    if (!org) throw new NotFoundException('Workspace not found.');
    if (!plan) throw new NotFoundException(`Pricing plan "${dto.planSlug}" not found.`);

    const existingSub = await this.subRepo.findOne({ where: { organizationId } });
    const billingEmail = existingSub?.billingEmail || user.email;
    const customerId = await this.ensureStripeCustomerForOrg(org, billingEmail, user.id);

    const allowedBases = [this.appConfig.frontendUrl, this.appConfig.appUrl];
    const successUrl = validateSafeRedirectUrl(
      dto.successUrl,
      allowedBases,
      '/billing?checkout=success&session_id={CHECKOUT_SESSION_ID}',
    );
    const cancelUrl = validateSafeRedirectUrl(
      dto.cancelUrl,
      allowedBases,
      '/billing?checkout=cancelled',
    );

    const session = await this.stripeClient.createSubscriptionCheckoutSession({
      customerId,
      organizationId: org.id,
      userId: user.id,
      plan,
      billingCycle: dto.billingCycle,
      successUrl,
      cancelUrl,
    });

    const amountCents =
      dto.billingCycle === 'annual' ? plan.annualPriceCents * 12 : plan.monthlyPriceCents;

    await this.paymentRepo.save(
      this.paymentRepo.create({
        organizationId: org.id,
        subscriptionId: existingSub?.id ?? null,
        paymentType: 'subscription',
        stripeCheckoutSessionId: session.id,
        description: `${plan.name} Plan (${dto.billingCycle})`,
        amountCents,
        currency: 'USD',
        creditsGranted: plan.monthlyCredits,
        status: 'pending',
        createdBy: user.id,
        updatedBy: user.id,
      }),
    );

    return {
      checkoutUrl: session.url,
      sessionId: session.id,
      plan: {
        id: plan.id,
        slug: plan.slug,
        name: plan.name,
        monthlyCredits: plan.monthlyCredits,
      },
      billingCycle: dto.billingCycle,
    };
  }

  async createTopupCheckout(
    organizationId: string,
    user: AuthenticatedUser,
    dto: CreateTopupCheckoutDto,
  ) {
    const [org, topupSetting] = await Promise.all([
      this.orgRepo.findOne({ where: { id: organizationId } }),
      this.settingRepo.findOne({ where: { settingKey: 'billing.credit_topup_packs' } }),
    ]);

    if (!org) throw new NotFoundException('Workspace not found.');
    const pack = resolveCreditTopupPack(dto.packId, topupSetting?.valueJson);
    if (!pack) {
      throw new BadRequestException(`Unknown credit top-up pack "${dto.packId}".`);
    }

    const existingSub = await this.subRepo.findOne({ where: { organizationId } });
    const billingEmail = existingSub?.billingEmail || user.email;
    const customerId = await this.ensureStripeCustomerForOrg(org, billingEmail, user.id);

    const allowedBases = [this.appConfig.frontendUrl, this.appConfig.appUrl];
    const successUrl = validateSafeRedirectUrl(
      dto.successUrl,
      allowedBases,
      '/billing?topup=success&session_id={CHECKOUT_SESSION_ID}',
    );
    const cancelUrl = validateSafeRedirectUrl(
      dto.cancelUrl,
      allowedBases,
      '/billing?topup=cancelled',
    );

    const session = await this.stripeClient.createTopupCheckoutSession({
      customerId,
      organizationId: org.id,
      userId: user.id,
      packId: pack.id,
      label: pack.label,
      credits: pack.credits,
      priceCents: pack.priceCents,
      successUrl,
      cancelUrl,
    });

    await this.paymentRepo.save(
      this.paymentRepo.create({
        organizationId: org.id,
        subscriptionId: existingSub?.id ?? null,
        paymentType: 'credit_topup',
        stripeCheckoutSessionId: session.id,
        description: `Credit Top-Up — ${pack.label}`,
        amountCents: pack.priceCents,
        currency: 'USD',
        creditsGranted: pack.credits,
        status: 'pending',
        createdBy: user.id,
        updatedBy: user.id,
      }),
    );

    return {
      checkoutUrl: session.url,
      sessionId: session.id,
      pack,
    };
  }

  async createPortalSession(
    organizationId: string,
    user: AuthenticatedUser,
    dto: CreatePortalSessionDto,
  ) {
    const org = await this.orgRepo.findOne({ where: { id: organizationId } });
    if (!org) throw new NotFoundException('Workspace not found.');

    const existingSub = await this.subRepo.findOne({ where: { organizationId } });
    const billingEmail = existingSub?.billingEmail || user.email;
    const customerId = await this.ensureStripeCustomerForOrg(org, billingEmail, user.id);

    const returnUrl = validateSafeRedirectUrl(
      dto.returnUrl,
      [this.appConfig.frontendUrl, this.appConfig.appUrl],
      '/billing',
    );

    const portal = await this.stripeClient.createBillingPortalSession(customerId, returnUrl);
    return {
      portalUrl: portal.url,
      sessionId: portal.id,
    };
  }

  async previewPlanChange(organizationId: string, dto: ChangePlanDto) {
    const [subscription, targetPlan] = await Promise.all([
      this.subRepo.findOne({ where: { organizationId }, relations: { plan: true } }),
      this.planRepo.findOne({ where: { slug: dto.planSlug, isActive: true } }),
    ]);

    if (!targetPlan) throw new NotFoundException(`Target plan "${dto.planSlug}" not found.`);
    if (!subscription) {
      throw new NotFoundException('No active workspace subscription found to preview.');
    }
    if (
      !subscription.stripeSubscriptionId ||
      (subscription.status !== 'active' && subscription.status !== 'trialing')
    ) {
      throw new BadRequestException(
        'An active paid Stripe subscription is required before previewing a plan change.',
      );
    }

    const currentPlan =
      subscription.plan ??
      (await this.planRepo.findOne({ where: { id: subscription.planId } }));
    if (!currentPlan) {
      throw new NotFoundException('No active workspace subscription found to preview.');
    }

    const now = new Date();
    const periodStart = subscription.currentPeriodStart ?? now;
    const periodEnd =
      subscription.currentPeriodEnd ??
      new Date(
        now.getTime() +
          (subscription.billingCycle === 'annual' ? 365 : 30) * 24 * 60 * 60 * 1000,
      );

    const localEstimate = calculatePlanUpgradeProration({
      currentPlanMonthlyCents: currentPlan.monthlyPriceCents,
      currentPlanAnnualCents: currentPlan.annualPriceCents,
      currentBillingCycle: subscription.billingCycle,
      currentMonthlyCredits: currentPlan.monthlyCredits,
      targetPlanMonthlyCents: targetPlan.monthlyPriceCents,
      targetPlanAnnualCents: targetPlan.annualPriceCents,
      targetBillingCycle: dto.billingCycle,
      targetMonthlyCredits: targetPlan.monthlyCredits,
      periodStart,
      periodEnd,
      now,
    });

    let stripePreview: { amountDueCents: number; currency: string; subtotalCents: number } | null =
      null;
    const targetPriceId = this.stripeClient.resolveStripePriceId(targetPlan, dto.billingCycle);

    if (
      this.stripeClient.isConfigured() &&
      subscription.stripeCustomerId &&
      subscription.stripeSubscriptionId &&
      targetPriceId
    ) {
      const preview = await this.stripeClient.previewSubscriptionProration({
        customerId: subscription.stripeCustomerId,
        stripeSubscriptionId: subscription.stripeSubscriptionId,
        newPriceId: targetPriceId,
      });
      stripePreview = {
        amountDueCents: preview.amount_due,
        subtotalCents: preview.subtotal,
        currency: preview.currency.toUpperCase(),
      };
    }

    return {
      currentPlan: {
        slug: currentPlan.slug,
        name: currentPlan.name,
        billingCycle: subscription.billingCycle,
      },
      targetPlan: {
        slug: targetPlan.slug,
        name: targetPlan.name,
        billingCycle: dto.billingCycle,
      },
      estimate: localEstimate,
      stripePreview,
    };
  }

  async changeSubscriptionPlan(organizationId: string, userId: string, dto: ChangePlanDto) {
    const [subscription, targetPlan] = await Promise.all([
      this.subRepo.findOne({ where: { organizationId }, relations: { plan: true } }),
      this.planRepo.findOne({ where: { slug: dto.planSlug, isActive: true } }),
    ]);

    if (!targetPlan) throw new NotFoundException(`Target plan "${dto.planSlug}" not found.`);
    if (!subscription) {
      throw new NotFoundException('No workspace subscription found.');
    }

    if (
      !subscription.stripeSubscriptionId ||
      (subscription.status !== 'active' && subscription.status !== 'trialing')
    ) {
      throw new BadRequestException(
        'An active paid Stripe subscription is required before changing plans. Complete checkout first.',
      );
    }

    const currentPlan =
      subscription.plan ??
      (await this.planRepo.findOne({ where: { id: subscription.planId } }));
    if (!currentPlan) {
      throw new NotFoundException('No workspace subscription found.');
    }

    if (
      currentPlan.slug === targetPlan.slug &&
      subscription.billingCycle === dto.billingCycle
    ) {
      throw new BadRequestException('Workspace is already on this plan and billing cycle.');
    }

    const prorate = dto.prorate ?? true;
    const now = new Date();
    const periodStart = subscription.currentPeriodStart ?? now;
    const periodEnd =
      subscription.currentPeriodEnd ??
      new Date(
        now.getTime() +
          (subscription.billingCycle === 'annual' ? 365 : 30) * 24 * 60 * 60 * 1000,
      );

    const calc = calculatePlanUpgradeProration({
      currentPlanMonthlyCents: currentPlan.monthlyPriceCents,
      currentPlanAnnualCents: currentPlan.annualPriceCents,
      currentBillingCycle: subscription.billingCycle,
      currentMonthlyCredits: currentPlan.monthlyCredits,
      targetPlanMonthlyCents: targetPlan.monthlyPriceCents,
      targetPlanAnnualCents: targetPlan.annualPriceCents,
      targetBillingCycle: dto.billingCycle,
      targetMonthlyCredits: targetPlan.monthlyCredits,
      periodStart,
      periodEnd,
      now,
    });

    const isUpgradeOrCreditIncrease =
      calc.isUpgrade || targetPlan.monthlyCredits > currentPlan.monthlyCredits;

    if (isUpgradeOrCreditIncrease && dto.prorate === false) {
      throw new BadRequestException(
        'Plan upgrades require immediate proration invoicing and cannot disable proration.',
      );
    }

    const targetPriceId = this.stripeClient.resolveStripePriceId(targetPlan, dto.billingCycle);
    if (!this.stripeClient.isConfigured() || !targetPriceId) {
      throw new BadRequestException(
        'Stripe Price ID for the target plan is not configured; cannot switch active Stripe subscription.',
      );
    }

    await this.stripeClient.switchSubscriptionPrice({
      stripeSubscriptionId: subscription.stripeSubscriptionId,
      newPriceId: targetPriceId,
      prorate,
      prorationBehavior: isUpgradeOrCreditIncrease
        ? 'always_invoice'
        : prorate
          ? 'create_prorations'
          : 'none',
      paymentBehavior: 'error_if_incomplete',
      metadata: {
        organizationId,
        planId: targetPlan.id,
        planSlug: targetPlan.slug,
        billingCycle: dto.billingCycle,
        previousPlanId: subscription.planId,
        previousPlanSlug: currentPlan.slug,
        previousBillingCycle: subscription.billingCycle,
        proratedCreditDelta: String(calc.proratedCreditDelta),
        actorUserId: userId,
      },
    });

    // Upgrades are fulfilled and prorated credits granted strictly by verified Stripe invoice.paid webhooks.
    if (!isUpgradeOrCreditIncrease) {
      subscription.planId = targetPlan.id;
      subscription.billingCycle = dto.billingCycle;
      subscription.cancelAtPeriodEnd = false;
      subscription.autoRenew = true;
      subscription.updatedBy = userId;
      await this.subRepo.save(subscription);
    }

    return {
      subscriptionId: subscription.id,
      planSlug: isUpgradeOrCreditIncrease ? currentPlan.slug : targetPlan.slug,
      targetPlanSlug: targetPlan.slug,
      billingCycle: isUpgradeOrCreditIncrease ? subscription.billingCycle : dto.billingCycle,
      targetBillingCycle: dto.billingCycle,
      pendingPaymentVerification: isUpgradeOrCreditIncrease,
      proration: calc,
      proratedCreditsGranted: 0,
    };
  }

  async cancelSubscription(organizationId: string, userId: string) {
    const subscription = await this.subRepo.findOne({ where: { organizationId } });
    if (!subscription) throw new NotFoundException('No active workspace subscription found.');
    if (!subscription.stripeSubscriptionId || subscription.status === 'incomplete') {
      throw new BadRequestException('No active paid Stripe subscription found to cancel.');
    }

    await this.stripeClient.setSubscriptionCancelAtPeriodEnd(subscription.stripeSubscriptionId, true);

    subscription.cancelAtPeriodEnd = true;
    subscription.autoRenew = false;
    subscription.canceledAt = new Date();
    subscription.updatedBy = userId;
    return this.subRepo.save(subscription);
  }

  async resumeSubscription(organizationId: string, userId: string) {
    const subscription = await this.subRepo.findOne({ where: { organizationId } });
    if (!subscription) throw new NotFoundException('No workspace subscription found.');
    if (
      !subscription.stripeSubscriptionId ||
      subscription.status === 'incomplete' ||
      subscription.status === 'canceled'
    ) {
      throw new BadRequestException(
        'Subscription cannot be resumed without an active Stripe subscription; start checkout instead.',
      );
    }

    await this.stripeClient.setSubscriptionCancelAtPeriodEnd(
      subscription.stripeSubscriptionId,
      false,
    );

    subscription.cancelAtPeriodEnd = false;
    subscription.autoRenew = true;
    subscription.canceledAt = null;
    subscription.updatedBy = userId;
    return this.subRepo.save(subscription);
  }

  async updatePaygSettings(organizationId: string, userId: string, dto: UpdatePaygDto) {
    if (dto.paygEnabled) {
      const flag = await this.flagRepo
        .findOne({ where: { flagKey: 'billing.pay_as_you_go' } })
        .catch(() => null);
      if (flag && !flag.isEnabled) {
        throw new ForbiddenException('Pay-As-You-Go billing is disabled by administrator.');
      }
    }

    const org = await this.orgRepo.findOne({ where: { id: organizationId } });
    if (!org) throw new NotFoundException('Workspace not found.');

    org.paygEnabled = dto.paygEnabled;
    if (dto.paygSpendingCapCents !== undefined) {
      org.paygSpendingCapCents = dto.paygSpendingCapCents;
    }
    org.updatedBy = userId;
    await this.orgRepo.save(org);

    return {
      organizationId: org.id,
      paygEnabled: org.paygEnabled,
      paygSpendingCapCents: org.paygSpendingCapCents,
    };
  }

  async triggerPaygMeterSync(organizationId: string, userId: string) {
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);

    const overageLogs = await this.usageRepo
      .createQueryBuilder('ul')
      .where('ul.organization_id = :orgId', { orgId: organizationId })
      .andWhere('ul.billable_amount_cents > 0')
      .andWhere('ul.created_at >= :monthStart', { monthStart })
      .orderBy('ul.created_at', 'DESC')
      .take(100)
      .getMany();

    let enqueued = 0;
    for (const log of overageLogs) {
      const meta = (log.metadataJson ?? {}) as Record<string, unknown>;
      if (meta.stripeMeterSyncedAt) continue;

      const qty =
        typeof meta.uncoveredCredits === 'number' && meta.uncoveredCredits > 0
          ? meta.uncoveredCredits
          : Math.abs(log.creditsDelta);

      const payload: BillingSyncJobPayload = {
        organizationId,
        userId,
        generationJobId: log.generationJobId ?? undefined,
        usageLogId: log.id,
        action: 'report_meter_usage',
        quantity: qty,
        idempotencyKey: `meter:${log.id}`,
      };

      await this.queueManager.enqueue(
        QUEUE_NAMES.BILLING_SYNC,
        'report-meter-usage',
        payload as unknown as Record<string, unknown>,
        {
          organizationId,
          generationJobId: log.generationJobId ?? undefined,
          idempotencyKey: payload.idempotencyKey,
        },
      );
      enqueued += 1;
    }

    return { enqueuedMeterEvents: enqueued };
  }

  async updateBillingProfile(
    organizationId: string,
    userId: string,
    dto: UpdateBillingProfileDto,
  ) {
    let sub = await this.subRepo.findOne({ where: { organizationId } });
    if (!sub) {
      const starter = await this.planRepo.findOne({ where: { slug: 'starter' } });
      if (!starter) throw new NotFoundException('Default Starter plan not seeded.');
      sub = this.subRepo.create({
        organizationId,
        planId: starter.id,
        billingCycle: 'monthly',
        status: 'incomplete',
        autoRenew: false,
        createdBy: userId,
        updatedBy: userId,
      });
    }

    if (dto.billingEmail !== undefined) sub.billingEmail = dto.billingEmail.trim().toLowerCase();
    if (dto.companyName !== undefined) sub.companyName = dto.companyName.trim();
    if (dto.taxId !== undefined) sub.taxId = dto.taxId.trim();
    sub.updatedBy = userId;

    return this.subRepo.save(sub);
  }

  async listUsageLogs(organizationId: string, capability?: string) {
    return this.usageRepo.find({
      where: capability
        ? { organizationId, capability: capability as UsageLogEntity['capability'] }
        : { organizationId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }

  async listPayments(organizationId: string) {
    return this.paymentRepo.find({
      where: { organizationId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }

  async generatePaymentInvoicePdf(
    organizationId: string,
    paymentId: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const [payment, org, sub] = await Promise.all([
      this.paymentRepo.findOne({ where: { id: paymentId, organizationId } }),
      this.orgRepo.findOne({ where: { id: organizationId } }),
      this.subRepo.findOne({ where: { organizationId } }),
    ]);

    if (!payment || !org) {
      throw new NotFoundException('Payment invoice record not found.');
    }

    const invoiceNumber =
      payment.stripeInvoiceId || `ADCRX-${payment.id.slice(0, 8).toUpperCase()}`;

    const buffer = buildInvoicePdfDocument({
      invoiceNumber,
      organizationName: org.name,
      billingEmail: sub?.billingEmail || 'billing@workspace.local',
      companyName: sub?.companyName,
      taxId: sub?.taxId,
      description: payment.description,
      paymentType: payment.paymentType,
      amountCents: payment.amountCents,
      currency: payment.currency,
      creditsGranted: payment.creditsGranted,
      status: payment.status,
      issuedAt: payment.createdAt,
      paidAt: payment.paidAt,
    });

    const safeFilename = `${invoiceNumber}.pdf`.replace(/[^a-zA-Z0-9._-]/g, '_');

    return {
      buffer,
      filename: safeFilename,
    };
  }

  async adjustWorkspaceCreditsAdmin(
    organizationId: string,
    actorUserId: string,
    dto: AdminAdjustCreditsDto,
  ) {
    if (dto.creditsDelta === 0) {
      throw new BadRequestException('creditsDelta cannot be zero.');
    }

    if (dto.creditsDelta > 0) {
      return this.quotaService.grantCreditsAtomic({
        organizationId,
        credits: dto.creditsDelta,
        action: 'admin_credit_adjustment',
        actorUserId,
        metadataJson: { reason: dto.reason.trim() },
      });
    }

    return this.dataSource.transaction(async (manager) => {
      const orgRepo = manager.getRepository(OrganizationEntity);
      const usageRepo = manager.getRepository(UsageLogEntity);

      const org = await orgRepo
        .createQueryBuilder('org')
        .setLock('pessimistic_write')
        .where('org.id = :orgId', { orgId: organizationId })
        .getOne();

      if (!org) throw new NotFoundException('Workspace not found.');

      const nextBalance = Math.max(0, org.creditBalance + dto.creditsDelta);
      const appliedDelta = nextBalance - org.creditBalance;
      org.creditBalance = nextBalance;
      org.updatedBy = actorUserId;
      await orgRepo.save(org);

      await usageRepo.save(
        usageRepo.create({
          organizationId,
          userId: actorUserId,
          generationJobId: null,
          providerSlug: 'admin',
          capability: 'export',
          action: 'admin_credit_adjustment',
          creditsDelta: appliedDelta,
          balanceAfter: nextBalance,
          billableAmountCents: 0,
          unitsConsumed: String(Math.abs(appliedDelta)),
          unitType: 'credits',
          metadataJson: { reason: dto.reason.trim() },
          createdBy: actorUserId,
          updatedBy: actorUserId,
        }),
      );

      return { newBalance: nextBalance };
    });
  }

  private async ensureStripeCustomerForOrg(
    org: OrganizationEntity,
    billingEmail: string,
    actorUserId: string,
  ): Promise<string> {
    const customerId = await this.stripeClient.ensureCustomer({
      stripeCustomerId: org.stripeCustomerId,
      organizationId: org.id,
      organizationName: org.name,
      billingEmail,
    });

    if (org.stripeCustomerId !== customerId) {
      org.stripeCustomerId = customerId;
      org.updatedBy = actorUserId;
      await this.orgRepo.save(org);

      await this.subRepo
        .update(
          { organizationId: org.id },
          { stripeCustomerId: customerId, updatedBy: actorUserId },
        )
        .catch(() => undefined);
    }

    return customerId;
  }
}

import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'node:crypto';
import { PinoLogger } from 'nestjs-pino';
import type Stripe from 'stripe';
import { Repository } from 'typeorm';
import { decryptSecret } from '../../common/security/crypto.util';
import { validateExternalUrl } from '../../common/security/ssrf.util';
import type { AppConfig, AuthConfig } from '../../config/configuration';
import {
  PaymentHistoryEntity,
  PricingPlanEntity,
  SubscriptionEntity,
  type SubscriptionStatus,
} from '../../database/entities/billing.entities';
import { OrganizationEntity } from '../../database/entities/identity.entities';
import {
  GeneratedVideoEntity,
  GenerationVariantEntity,
  RenderEntity,
  UgcJobEntity,
} from '../../database/entities/media-generation.entities';
import {
  ProviderEntity,
  ProviderSettingEntity,
  WebhookEventEntity,
  type WebhookSource,
} from '../../database/entities/platform-admin.entities';
import {
  calculatePlanUpgradeProration,
  verifyHmacSha256Signature,
} from '../billing/billing-helpers.util';
import { StripeClientService } from '../billing/stripe-client.service';
import { GenerationQuotaService } from '../media-generation/generation-quota.service';
import { QueueManagerService } from '../queues/queue-manager.service';
import { QUEUE_NAMES, type WebhookJobPayload } from '../queues/queue.constants';
import { RealtimeBusService } from '../realtime/realtime-bus.service';

@Injectable()
export class WebhooksService {
  private readonly appConfig: AppConfig;
  private readonly authConfig: AuthConfig;

  constructor(
    @InjectRepository(WebhookEventEntity)
    private readonly webhookRepo: Repository<WebhookEventEntity>,
    @InjectRepository(OrganizationEntity)
    private readonly orgRepo: Repository<OrganizationEntity>,
    @InjectRepository(PricingPlanEntity)
    private readonly planRepo: Repository<PricingPlanEntity>,
    @InjectRepository(SubscriptionEntity)
    private readonly subRepo: Repository<SubscriptionEntity>,
    @InjectRepository(PaymentHistoryEntity)
    private readonly paymentRepo: Repository<PaymentHistoryEntity>,
    @InjectRepository(ProviderEntity)
    private readonly providerRepo: Repository<ProviderEntity>,
    @InjectRepository(ProviderSettingEntity)
    private readonly providerSettingRepo: Repository<ProviderSettingEntity>,
    @InjectRepository(GeneratedVideoEntity)
    private readonly videoRepo: Repository<GeneratedVideoEntity>,
    @InjectRepository(RenderEntity)
    private readonly renderRepo: Repository<RenderEntity>,
    @InjectRepository(UgcJobEntity)
    private readonly ugcRepo: Repository<UgcJobEntity>,
    @InjectRepository(GenerationVariantEntity)
    private readonly variantRepo: Repository<GenerationVariantEntity>,
    private readonly stripeClient: StripeClientService,
    private readonly quotaService: GenerationQuotaService,
    private readonly queueManager: QueueManagerService,
    private readonly realtimeBus: RealtimeBusService,
    private readonly logger: PinoLogger,
    configService: ConfigService,
  ) {
    this.logger.setContext(WebhooksService.name);
    this.appConfig = configService.getOrThrow<AppConfig>('app');
    this.authConfig = configService.getOrThrow<AuthConfig>('auth');
  }

  async handleStripeWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    if (!rawBody || rawBody.length === 0 || !signature) {
      throw new BadRequestException('Missing Stripe raw request body or stripe-signature header.');
    }
    if (!this.stripeClient.isWebhookConfigured()) {
      throw new ServiceUnavailableException('Stripe webhook verification secret is not configured.');
    }

    let event: Stripe.Event;
    try {
      event = this.stripeClient.constructWebhookEvent(rawBody, signature);
    } catch (err) {
      this.logger.warn({ err }, 'Rejected Stripe webhook with invalid signature');
      throw new UnauthorizedException('Invalid Stripe webhook signature.');
    }

    const existing = await this.webhookRepo.findOne({
      where: { source: 'stripe', externalEventId: event.id },
    });
    if (existing?.status === 'processed' || existing?.status === 'processing') {
      return { received: true, deduplicated: true, eventId: event.id };
    }

    const record =
      existing ??
      (await this.webhookRepo.save(
        this.webhookRepo.create({
          source: 'stripe',
          externalEventId: event.id,
          eventType: event.type,
          signatureValid: true,
          status: 'processing',
          payloadJson: {
            id: event.id,
            type: event.type,
            created: event.created,
          },
        }),
      ));

    try {
      await this.dispatchStripeEvent(event);
      record.status = 'processed';
      record.processedAt = new Date();
      record.errorMessage = null;
      await this.webhookRepo.save(record);

      return { received: true, deduplicated: false, eventId: event.id, type: event.type };
    } catch (err) {
      record.status = 'failed';
      record.errorMessage = err instanceof Error ? err.message : 'Stripe webhook processing failed';
      await this.webhookRepo.save(record);
      throw err;
    }
  }

  async handleProviderWebhook(
    source: string,
    rawBody: Buffer | undefined,
    payload: Record<string, unknown>,
    headers: Record<string, string | string[] | undefined>,
  ) {
    const allowed: WebhookSource[] = ['heygen', 'creatify', 'shotstack', 'fal_ai'];
    if (!allowed.includes(source as WebhookSource)) {
      throw new BadRequestException(`Unsupported provider webhook source "${source}".`);
    }
    if (!rawBody || rawBody.length === 0) {
      throw new BadRequestException('Missing raw webhook request body.');
    }
    const webhookSource = source as WebhookSource;

    const provider = await this.providerRepo.findOne({ where: { slug: source } });
    if (!provider) {
      throw new ServiceUnavailableException(
        `Webhook verification cannot proceed; provider "${source}" is not configured.`,
      );
    }

    const secretSetting = await this.providerSettingRepo.findOne({
      where: { providerId: provider.id, settingKey: 'webhook_secret' },
    });
    if (!secretSetting?.encryptedValue) {
      throw new ServiceUnavailableException(
        `Webhook verification secret is not configured for provider "${source}".`,
      );
    }

    let secret = '';
    try {
      secret = decryptSecret(
        secretSetting.encryptedValue,
        this.authConfig.tokenEncryptionKey,
      );
    } catch {
      throw new ServiceUnavailableException(
        `Failed to decrypt webhook verification secret for provider "${source}".`,
      );
    }
    if (!secret) {
      throw new ServiceUnavailableException(
        `Webhook verification secret is empty for provider "${source}".`,
      );
    }

    const sigHeader =
      this.readHeader(headers, 'x-webhook-signature') ||
      this.readHeader(headers, 'x-signature') ||
      this.readHeader(headers, 'x-shotstack-signature') ||
      this.readHeader(headers, 'x-heygen-signature') ||
      this.readHeader(headers, 'x-fal-signature');

    if (!sigHeader || !verifyHmacSha256Signature(rawBody, sigHeader, secret, 'hex')) {
      throw new UnauthorizedException(`Invalid webhook signature for provider "${source}".`);
    }

    const timestampHeader =
      this.readHeader(headers, 'x-webhook-timestamp') ||
      this.readHeader(headers, 'x-timestamp');
    if (timestampHeader) {
      this.assertFreshWebhookTimestamp(timestampHeader, `provider "${source}"`);
    }

    const bodyDigest = createHash('sha256').update(rawBody).digest('hex');
    const rawCandidateId = String(
      payload.event_id ??
        payload.id ??
        payload.request_id ??
        payload.video_id ??
        '',
    ).trim();
    const externalEventId = (rawCandidateId || `sha256:${bodyDigest}`).slice(0, 160);

    const existing = await this.webhookRepo.findOne({
      where: { source: webhookSource, externalEventId },
    });
    if (
      existing &&
      (existing.status === 'processed' ||
        existing.status === 'processing' ||
        existing.status === 'ignored' ||
        existing.status === 'received')
    ) {
      return { received: true, deduplicated: true, eventId: externalEventId };
    }

    await this.validateWebhookPayloadUrls(payload);

    const eventType = String(payload.event_type ?? payload.type ?? payload.status ?? 'callback');
    const record =
      existing ??
      (await this.webhookRepo.save(
        this.webhookRepo.create({
          source: webhookSource,
          externalEventId,
          eventType: eventType.slice(0, 120),
          signatureValid: true,
          status: 'processing',
          payloadJson: payload,
        }),
      ));

    if (existing) {
      record.status = 'processing';
      record.signatureValid = true;
      await this.webhookRepo.save(record);
    }

    try {
      const updated = await this.applyProviderCallback(webhookSource, payload);

      record.status = updated.matched ? 'processed' : 'ignored';
      record.processedAt = new Date();
      record.errorMessage = null;
      await this.webhookRepo.save(record);

      const jobPayload: WebhookJobPayload = {
        organizationId: updated.organizationId ?? 'platform',
        webhookEventId: record.id,
        source: webhookSource,
        eventType: record.eventType,
        idempotencyKey: `wh:${webhookSource}:${externalEventId}`,
      };

      await this.queueManager
        .enqueue(
          QUEUE_NAMES.WEBHOOKS,
          `webhook-${webhookSource}`,
          jobPayload as unknown as Record<string, unknown>,
          {
            organizationId: updated.organizationId ?? undefined,
            idempotencyKey: jobPayload.idempotencyKey,
          },
        )
        .catch(() => undefined);

      return {
        received: true,
        deduplicated: false,
        matched: updated.matched,
        webhookEventId: record.id,
      };
    } catch (err) {
      record.status = 'failed';
      record.errorMessage = err instanceof Error ? err.message : 'Provider webhook processing failed';
      await this.webhookRepo.save(record);
      throw err;
    }
  }

  async handleShopifyWebhook(
    rawBody: Buffer | undefined,
    payload: Record<string, unknown>,
    headers: Record<string, string | string[] | undefined>,
  ) {
    if (!rawBody || rawBody.length === 0) {
      throw new BadRequestException('Missing raw webhook request body.');
    }

    const secret = this.stripeClient.getShopifyWebhookSecret();
    if (!secret) {
      throw new ServiceUnavailableException('Shopify webhook verification secret is not configured.');
    }

    const hmacHeader = this.readHeader(headers, 'x-shopify-hmac-sha256');
    if (!hmacHeader || !verifyHmacSha256Signature(rawBody, hmacHeader, secret, 'base64')) {
      throw new UnauthorizedException('Invalid Shopify webhook HMAC signature.');
    }

    const triggeredAt = this.readHeader(headers, 'x-shopify-triggered-at');
    if (triggeredAt) {
      this.assertFreshWebhookTimestamp(triggeredAt, 'Shopify');
    }

    const bodyDigest = createHash('sha256').update(rawBody).digest('hex');
    const webhookIdHeader = this.readHeader(headers, 'x-shopify-webhook-id')?.trim();
    const externalEventId = (webhookIdHeader || `sha256:${bodyDigest}`).slice(0, 160);
    const topic = (this.readHeader(headers, 'x-shopify-topic') || 'unknown').trim();
    const shopDomain = (this.readHeader(headers, 'x-shopify-shop-domain') || '').trim().toLowerCase();

    if (shopDomain && !this.isValidPublicDomain(shopDomain)) {
      throw new BadRequestException('Invalid Shopify shop domain header.');
    }

    const existing = await this.webhookRepo.findOne({
      where: { source: 'shopify', externalEventId },
    });
    if (existing && (existing.status === 'processed' || existing.status === 'processing')) {
      return { received: true, deduplicated: true, eventId: externalEventId };
    }

    await this.validateWebhookPayloadUrls(payload);

    const record =
      existing ??
      (await this.webhookRepo.save(
        this.webhookRepo.create({
          source: 'shopify',
          externalEventId,
          eventType: topic.slice(0, 120),
          signatureValid: true,
          status: 'processing',
          payloadJson: { topic, shopDomain, payload },
        }),
      ));

    if (existing) {
      record.status = 'processing';
      record.signatureValid = true;
      await this.webhookRepo.save(record);
    }

    try {
      if (topic === 'app/uninstalled' && shopDomain) {
        await this.orgRepo
          .update(
            { shopifyDomain: shopDomain },
            { shopifyAccessTokenEnc: null },
          )
          .catch(() => undefined);
      }

      record.status = 'processed';
      record.processedAt = new Date();
      record.errorMessage = null;
      await this.webhookRepo.save(record);

      return { received: true, deduplicated: false, webhookEventId: record.id, topic };
    } catch (err) {
      record.status = 'failed';
      record.errorMessage = err instanceof Error ? err.message : 'Shopify webhook processing failed';
      await this.webhookRepo.save(record);
      throw err;
    }
  }

  async listWebhookEventsAdmin(source?: string, status?: string) {
    const qb = this.webhookRepo
      .createQueryBuilder('wh')
      .orderBy('wh.created_at', 'DESC')
      .take(100);

    if (source) qb.andWhere('wh.source = :source', { source });
    if (status) qb.andWhere('wh.status = :status', { status });
    return qb.getMany();
  }

  async replayWebhookEventAdmin(webhookEventId: string) {
    const record = await this.webhookRepo.findOne({ where: { id: webhookEventId } });
    if (!record) throw new NotFoundException('Webhook event not found.');

    const payload: WebhookJobPayload = {
      organizationId: 'platform',
      webhookEventId: record.id,
      source: record.source,
      eventType: record.eventType,
      idempotencyKey: `replay:${record.id}:${Date.now()}`,
    };

    const bullJob = await this.queueManager.enqueue(
      QUEUE_NAMES.WEBHOOKS,
      `replay-${record.source}`,
      payload as unknown as Record<string, unknown>,
      { idempotencyKey: payload.idempotencyKey },
    );

    return {
      replayed: true,
      bullJobId: bullJob?.bullJobId ?? null,
      webhookEventId: record.id,
    };
  }

  private async dispatchStripeEvent(event: Stripe.Event): Promise<void> {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object as Stripe.Checkout.Session;
        await this.handleCheckoutCompleted(session);
        break;
      }
      case 'checkout.session.async_payment_failed': {
        const session = event.data.object as Stripe.Checkout.Session;
        await this.handleCheckoutAsyncPaymentFailed(session);
        break;
      }
      case 'invoice.paid': {
        const invoice = event.data.object as Stripe.Invoice;
        await this.handleInvoicePaid(invoice);
        break;
      }
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        await this.handleInvoicePaymentFailed(invoice);
        break;
      }
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        await this.handleSubscriptionLifecycle(subscription, event.type);
        break;
      }
      default:
        break;
    }
  }

  private async handleCheckoutCompleted(session: Stripe.Checkout.Session): Promise<void> {
    const meta = session.metadata ?? {};
    const organizationId = meta.organizationId || session.client_reference_id;
    if (!organizationId) return;

    if (meta.type === 'credit_topup') {
      const existingPayment = await this.paymentRepo.findOne({
        where: { stripeCheckoutSessionId: session.id, organizationId },
      });

      if (existingPayment?.status === 'paid') {
        return;
      }

      if (session.payment_status !== 'paid') {
        this.logger.warn(
          {
            checkoutSessionId: session.id,
            organizationId,
            paymentStatus: session.payment_status,
          },
          'Deferring credit top-up fulfillment until Stripe checkout payment_status is paid',
        );
        if (existingPayment && typeof session.payment_intent === 'string') {
          existingPayment.stripePaymentIntentId = session.payment_intent;
          await this.paymentRepo.save(existingPayment);
        }
        return;
      }

      if (existingPayment && existingPayment.paymentType !== 'credit_topup') {
        return;
      }

      const expectedAmount = existingPayment?.amountCents ?? 1;
      const amountTotal = session.amount_total ?? 0;
      if (amountTotal < expectedAmount) {
        throw new BadRequestException(
          'Stripe Checkout session amount_total is less than the expected top-up price.',
        );
      }

      const credits = existingPayment
        ? existingPayment.creditsGranted
        : Math.round(Number(meta.credits ?? 0));
      if (!Number.isFinite(credits) || credits <= 0) {
        return;
      }

      if (existingPayment) {
        existingPayment.status = 'paid';
        existingPayment.paidAt = new Date();
        existingPayment.stripePaymentIntentId =
          typeof session.payment_intent === 'string' ? session.payment_intent : null;
        await this.paymentRepo.save(existingPayment);
      } else {
        await this.paymentRepo.save(
          this.paymentRepo.create({
            organizationId,
            paymentType: 'credit_topup',
            stripeCheckoutSessionId: session.id,
            stripePaymentIntentId:
              typeof session.payment_intent === 'string' ? session.payment_intent : null,
            description: `Credit Top-Up (${credits} credits)`,
            amountCents: amountTotal,
            currency: (session.currency ?? 'usd').toUpperCase(),
            creditsGranted: credits,
            status: 'paid',
            paidAt: new Date(),
          }),
        );
      }

      await this.quotaService.grantCreditsAtomic({
        organizationId,
        credits,
        action: 'stripe_credit_topup',
        actorUserId: meta.userId ?? null,
        metadataJson: {
          stripeCheckoutSessionId: session.id,
          packId: meta.packId ?? null,
        },
      });
      return;
    }

    if (session.mode === 'subscription' && meta.planId) {
      const isSubscriptionPaymentVerified =
        session.payment_status === 'paid' ||
        (session.payment_status === 'no_payment_required' && (session.amount_total ?? 0) === 0);

      if (!isSubscriptionPaymentVerified) {
        this.logger.warn(
          {
            checkoutSessionId: session.id,
            organizationId,
            paymentStatus: session.payment_status,
          },
          'Deferring subscription activation until Stripe checkout payment_status is paid',
        );
        return;
      }

      const verifiedPlan = await this.planRepo.findOne({
        where: { id: meta.planId, isActive: true },
      });
      if (!verifiedPlan) {
        return;
      }

      const stripeSubId =
        typeof session.subscription === 'string' ? session.subscription : session.subscription?.id;
      const stripeCustomerId =
        typeof session.customer === 'string' ? session.customer : session.customer?.id;

      let sub = await this.subRepo.findOne({ where: { organizationId } });
      if (!sub) {
        sub = this.subRepo.create({
          organizationId,
          planId: verifiedPlan.id,
          billingCycle: meta.billingCycle === 'annual' ? 'annual' : 'monthly',
          status: 'active',
        });
      } else {
        sub.planId = verifiedPlan.id;
        sub.billingCycle = meta.billingCycle === 'annual' ? 'annual' : 'monthly';
        sub.status = 'active';
      }

      sub.stripeCustomerId = stripeCustomerId ?? sub.stripeCustomerId;
      sub.stripeSubscriptionId = stripeSubId ?? sub.stripeSubscriptionId;
      sub.autoRenew = true;
      sub.cancelAtPeriodEnd = false;
      await this.subRepo.save(sub);

      if (stripeCustomerId) {
        await this.orgRepo
          .update({ id: organizationId }, { stripeCustomerId })
          .catch(() => undefined);
      }

      const pendingPayment = await this.paymentRepo.findOne({
        where: { stripeCheckoutSessionId: session.id, organizationId },
      });
      if (pendingPayment && pendingPayment.status !== 'paid') {
        pendingPayment.status = 'paid';
        pendingPayment.paidAt = new Date();
        pendingPayment.subscriptionId = sub.id;
        await this.paymentRepo.save(pendingPayment);
      }
    }
  }

  private async handleCheckoutAsyncPaymentFailed(session: Stripe.Checkout.Session): Promise<void> {
    const meta = session.metadata ?? {};
    const organizationId = meta.organizationId || session.client_reference_id;
    if (!organizationId) return;

    const existingPayment = await this.paymentRepo.findOne({
      where: { stripeCheckoutSessionId: session.id, organizationId },
    });
    if (existingPayment && existingPayment.status !== 'paid') {
      existingPayment.status = 'failed';
      existingPayment.stripePaymentIntentId =
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : existingPayment.stripePaymentIntentId;
      await this.paymentRepo.save(existingPayment);
    }
  }

  private async handleInvoicePaid(invoice: Stripe.Invoice): Promise<void> {
    if (invoice.status && invoice.status !== 'paid') {
      return;
    }

    const customerId =
      typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
    const subscriptionRef = invoice.parent?.subscription_details?.subscription;
    const stripeSubId =
      typeof subscriptionRef === 'string' ? subscriptionRef : subscriptionRef?.id;
    const subDetailsMeta = (invoice.parent?.subscription_details?.metadata ?? {}) as Record<
      string,
      string | undefined
    >;

    const sub = stripeSubId
      ? await this.subRepo.findOne({
          where: { stripeSubscriptionId: stripeSubId },
          relations: { plan: true },
        })
      : customerId
        ? await this.subRepo.findOne({
            where: { stripeCustomerId: customerId },
            relations: { plan: true },
          })
        : subDetailsMeta.organizationId
          ? await this.subRepo.findOne({
              where: { organizationId: subDetailsMeta.organizationId },
              relations: { plan: true },
            })
          : null;

    if (!sub) return;

    const existingInvoice = await this.paymentRepo.findOne({
      where: { stripeInvoiceId: invoice.id, organizationId: sub.organizationId },
    });
    if (existingInvoice?.status === 'paid') {
      return;
    }

    const subPlan =
      sub.plan ??
      (await this.planRepo.findOne({ where: { id: sub.planId } }));

    let creditsToGrant = 0;
    let invoiceDescription = subPlan ? `${subPlan.name} Plan Renewal` : 'Subscription Invoice';

    if (
      invoice.billing_reason === 'subscription_create' ||
      invoice.billing_reason === 'subscription_cycle'
    ) {
      creditsToGrant = subPlan ? subPlan.monthlyCredits : 0;
    } else if (invoice.billing_reason === 'subscription_update') {
      const resolvedUpgrade = await this.resolvePlanFromInvoiceOrMetadata(
        invoice,
        sub.organizationId,
        subDetailsMeta,
      );

      if (resolvedUpgrade) {
        const previousPlan = subPlan;
        const previousCycle = sub.billingCycle;
        const targetPlan = resolvedUpgrade.plan;
        const targetCycle = resolvedUpgrade.billingCycle;

        if (
          previousPlan &&
          (invoice.amount_paid ?? 0) > 0 &&
          targetPlan.monthlyCredits > previousPlan.monthlyCredits
        ) {
          const periodStart =
            sub.currentPeriodStart ??
            (invoice.period_start ? new Date(invoice.period_start * 1000) : new Date());
          const periodEnd =
            sub.currentPeriodEnd ??
            (invoice.period_end
              ? new Date(invoice.period_end * 1000)
              : new Date(
                  periodStart.getTime() +
                    (previousCycle === 'annual' ? 365 : 30) * 24 * 60 * 60 * 1000,
                ));

          const calc = calculatePlanUpgradeProration({
            currentPlanMonthlyCents: previousPlan.monthlyPriceCents,
            currentPlanAnnualCents: previousPlan.annualPriceCents,
            currentBillingCycle: previousCycle,
            currentMonthlyCredits: previousPlan.monthlyCredits,
            targetPlanMonthlyCents: targetPlan.monthlyPriceCents,
            targetPlanAnnualCents: targetPlan.annualPriceCents,
            targetBillingCycle: targetCycle,
            targetMonthlyCredits: targetPlan.monthlyCredits,
            periodStart,
            periodEnd,
          });

          const metaDelta = Number(subDetailsMeta.proratedCreditDelta ?? 0);
          const candidateDelta =
            calc.proratedCreditDelta > 0
              ? calc.proratedCreditDelta
              : Number.isFinite(metaDelta) && metaDelta > 0
                ? Math.round(metaDelta)
                : 0;

          if (candidateDelta > 0) {
            const subPayments = await this.paymentRepo.find({
              where: {
                organizationId: sub.organizationId,
                subscriptionId: sub.id,
                paymentType: 'subscription',
                status: 'paid',
              },
            });
            const periodStartMs = periodStart.getTime();
            const grantedInPeriod = subPayments.reduce((sum, payment) => {
              const paidMs = payment.paidAt ? new Date(payment.paidAt).getTime() : 0;
              return paidMs >= periodStartMs ? sum + payment.creditsGranted : sum;
            }, 0);
            const remainingRoom = Math.max(0, targetPlan.monthlyCredits - grantedInPeriod);
            creditsToGrant = Math.min(candidateDelta, remainingRoom);
          }
        }

        sub.planId = targetPlan.id;
        sub.plan = targetPlan;
        sub.billingCycle = targetCycle;
        sub.cancelAtPeriodEnd = false;
        sub.autoRenew = true;
        invoiceDescription = `${targetPlan.name} Plan Upgrade (${targetCycle})`;
      }
    }

    const safeInvoiceUrl = await this.sanitizeOptionalWebhookUrl(invoice.hosted_invoice_url);

    if (existingInvoice) {
      existingInvoice.status = 'paid';
      existingInvoice.paidAt = new Date();
      existingInvoice.creditsGranted = creditsToGrant;
      existingInvoice.amountCents = invoice.amount_paid;
      existingInvoice.invoiceUrl = safeInvoiceUrl ?? existingInvoice.invoiceUrl;
      await this.paymentRepo.save(existingInvoice);
    } else {
      await this.paymentRepo.save(
        this.paymentRepo.create({
          organizationId: sub.organizationId,
          subscriptionId: sub.id,
          paymentType: 'subscription',
          stripeInvoiceId: invoice.id,
          description: invoiceDescription,
          amountCents: invoice.amount_paid,
          currency: invoice.currency.toUpperCase(),
          creditsGranted: creditsToGrant,
          status: 'paid',
          invoiceUrl: safeInvoiceUrl,
          paidAt: new Date(),
        }),
      );
    }

    sub.status = 'active';
    if (stripeSubId && !sub.stripeSubscriptionId) {
      sub.stripeSubscriptionId = stripeSubId;
    }
    if (invoice.period_start) sub.currentPeriodStart = new Date(invoice.period_start * 1000);
    if (invoice.period_end) sub.currentPeriodEnd = new Date(invoice.period_end * 1000);
    await this.subRepo.save(sub);

    if (creditsToGrant > 0) {
      await this.quotaService.grantCreditsAtomic({
        organizationId: sub.organizationId,
        credits: creditsToGrant,
        action: `stripe_${invoice.billing_reason ?? 'invoice_paid'}`,
        actorUserId: subDetailsMeta.actorUserId ?? null,
        metadataJson: { stripeInvoiceId: invoice.id },
      });
    }
  }

  private async resolvePlanFromInvoiceOrMetadata(
    invoice: Stripe.Invoice,
    expectedOrgId: string,
    subDetailsMeta: Record<string, string | undefined>,
  ): Promise<{ plan: PricingPlanEntity; billingCycle: 'monthly' | 'annual' } | null> {
    const lineItems = invoice.lines?.data ?? [];
    for (let i = lineItems.length - 1; i >= 0; i -= 1) {
      const line = lineItems[i] as Stripe.InvoiceLineItem & {
        price?: { id?: string | null } | null;
      };
      if ((line.amount ?? 0) <= 0) continue;
      const priceRef = line.pricing?.price_details?.price ?? line.price?.id;
      const stripePriceId = typeof priceRef === 'string' ? priceRef : undefined;
      if (stripePriceId) {
        const matched = await this.planRepo.findOne({
          where: [
            { stripeMonthlyPriceId: stripePriceId, isActive: true },
            { stripeAnnualPriceId: stripePriceId, isActive: true },
          ],
        });
        if (matched) {
          return {
            plan: matched,
            billingCycle: matched.stripeAnnualPriceId === stripePriceId ? 'annual' : 'monthly',
          };
        }
      }
    }

    if (subDetailsMeta.planId && subDetailsMeta.organizationId === expectedOrgId) {
      const plan = await this.planRepo.findOne({
        where: { id: subDetailsMeta.planId, isActive: true },
      });
      if (plan) {
        return {
          plan,
          billingCycle: subDetailsMeta.billingCycle === 'annual' ? 'annual' : 'monthly',
        };
      }
    }

    return null;
  }

  private async handleInvoicePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
    const subscriptionRef = invoice.parent?.subscription_details?.subscription;
    const stripeSubId =
      typeof subscriptionRef === 'string' ? subscriptionRef : subscriptionRef?.id;
    if (!stripeSubId) return;

    const sub = await this.subRepo.findOne({ where: { stripeSubscriptionId: stripeSubId } });
    if (!sub) return;

    sub.status = 'past_due';
    await this.subRepo.save(sub);

    const safeInvoiceUrl = await this.sanitizeOptionalWebhookUrl(invoice.hosted_invoice_url);

    await this.paymentRepo.save(
      this.paymentRepo.create({
        organizationId: sub.organizationId,
        subscriptionId: sub.id,
        paymentType: 'subscription',
        stripeInvoiceId: invoice.id,
        description: 'Subscription Invoice Payment Failed',
        amountCents: invoice.amount_due,
        currency: invoice.currency.toUpperCase(),
        creditsGranted: 0,
        status: 'failed',
        invoiceUrl: safeInvoiceUrl,
      }),
    );
  }

  private async handleSubscriptionLifecycle(
    stripeSub: Stripe.Subscription,
    eventType: string,
  ): Promise<void> {
    const sub = await this.subRepo.findOne({ where: { stripeSubscriptionId: stripeSub.id } });
    if (!sub) return;

    const statusMap: Record<string, SubscriptionStatus> = {
      trialing: 'trialing',
      active: 'active',
      past_due: 'past_due',
      canceled: 'canceled',
      incomplete: 'incomplete',
      incomplete_expired: 'canceled',
      unpaid: 'past_due',
      paused: 'past_due',
    };

    const nextStatus: SubscriptionStatus =
      eventType === 'customer.subscription.deleted'
        ? 'canceled'
        : (statusMap[stripeSub.status] ?? sub.status);
    sub.status = nextStatus;
    sub.cancelAtPeriodEnd = stripeSub.cancel_at_period_end;
    sub.autoRenew = !stripeSub.cancel_at_period_end && nextStatus !== 'canceled';
    if (stripeSub.canceled_at) {
      sub.canceledAt = new Date(stripeSub.canceled_at * 1000);
    }

    const firstItem = stripeSub.items?.data?.[0];
    if (firstItem?.current_period_start) {
      sub.currentPeriodStart = new Date(firstItem.current_period_start * 1000);
    }
    if (firstItem?.current_period_end) {
      sub.currentPeriodEnd = new Date(firstItem.current_period_end * 1000);
    }

    const stripePriceId = firstItem?.price?.id;
    if (stripePriceId && (nextStatus === 'active' || nextStatus === 'trialing')) {
      const matchedPlan = await this.planRepo.findOne({
        where: [
          { stripeMonthlyPriceId: stripePriceId },
          { stripeAnnualPriceId: stripePriceId },
        ],
      });
      if (matchedPlan) {
        sub.planId = matchedPlan.id;
        sub.billingCycle =
          matchedPlan.stripeAnnualPriceId === stripePriceId ? 'annual' : 'monthly';
      }
    }

    await this.subRepo.save(sub);
  }

  private async applyProviderCallback(
    source: WebhookSource,
    payload: Record<string, unknown>,
  ): Promise<{ matched: boolean; organizationId?: string }> {
    const externalId = String(
      payload.render_id ?? payload.video_id ?? payload.task_id ?? payload.id ?? '',
    ).trim();
    if (!externalId) {
      return { matched: false };
    }

    const rawStatus = String(payload.status ?? payload.state ?? '').toLowerCase();
    const isCompleted = rawStatus === 'completed' || rawStatus === 'done' || rawStatus === 'succeeded';
    const isFailed = rawStatus === 'failed' || rawStatus === 'error';
    if (!isCompleted && !isFailed) {
      return { matched: false };
    }

    const rawMediaUrl =
      typeof payload.url === 'string'
        ? payload.url
        : typeof payload.video_url === 'string'
          ? payload.video_url
          : typeof payload.output_url === 'string'
            ? payload.output_url
            : null;
    const rawThumbnailUrl = typeof payload.thumbnail_url === 'string' ? payload.thumbnail_url : null;

    const mediaUrl = rawMediaUrl ? (await this.assertSafeWebhookUrl(rawMediaUrl)) : null;
    const thumbnailUrl = rawThumbnailUrl
      ? await this.assertSafeWebhookUrl(rawThumbnailUrl)
      : null;

    if (source === 'shotstack') {
      const render = await this.renderRepo.findOne({ where: { externalRenderId: externalId } });
      if (!render) return { matched: false };
      if (
        render.generationJobId &&
        (await this.queueManager.isGenerationJobCancelled?.(
          render.generationJobId,
          render.organizationId,
        ))
      ) {
        return { matched: false, organizationId: render.organizationId };
      }
      render.status = isCompleted ? 'completed' : 'failed';
      if (mediaUrl) render.outputUrl = mediaUrl;
      if (thumbnailUrl) render.thumbnailUrl = thumbnailUrl;
      await this.renderRepo.save(render);

      await this.updateJobAndVariantFromWebhook({
        organizationId: render.organizationId,
        generationJobId: render.generationJobId,
        externalTaskId: externalId,
        status: isCompleted ? 'completed' : 'failed',
        mediaUrl,
        thumbnailUrl,
        source,
      });

      return { matched: true, organizationId: render.organizationId };
    }

    if (source === 'heygen' || source === 'creatify') {
      const ugc = await this.ugcRepo.findOne({ where: { externalJobId: externalId } });
      if (!ugc) return { matched: false };
      if (
        ugc.generationJobId &&
        (await this.queueManager.isGenerationJobCancelled?.(
          ugc.generationJobId,
          ugc.organizationId,
        ))
      ) {
        return { matched: false, organizationId: ugc.organizationId };
      }
      ugc.status = isCompleted ? 'completed' : 'failed';
      if (mediaUrl) ugc.videoUrl = mediaUrl;
      if (thumbnailUrl) ugc.thumbnailUrl = thumbnailUrl;
      await this.ugcRepo.save(ugc);

      await this.updateJobAndVariantFromWebhook({
        organizationId: ugc.organizationId,
        generationJobId: ugc.generationJobId,
        externalTaskId: externalId,
        status: isCompleted ? 'completed' : 'failed',
        mediaUrl,
        thumbnailUrl,
        source,
      });

      return { matched: true, organizationId: ugc.organizationId };
    }

    if (source === 'fal_ai') {
      const variant = await this.variantRepo.findOne({ where: { externalTaskId: externalId } });
      const orgId = variant?.organizationId;
      if (variant) {
        if (
          variant.generationJobId &&
          (await this.queueManager.isGenerationJobCancelled?.(
            variant.generationJobId,
            variant.organizationId,
          ))
        ) {
          return { matched: false, organizationId: orgId };
        }
        await this.updateJobAndVariantFromWebhook({
          organizationId: variant.organizationId,
          generationJobId: variant.generationJobId,
          externalTaskId: externalId,
          status: isCompleted ? 'completed' : 'failed',
          mediaUrl,
          thumbnailUrl,
          source,
        });
        return { matched: true, organizationId: orgId };
      }

      const vid = await this.videoRepo.findOne({ where: { generationJobId: externalId } });
      if (vid) {
        if (
          vid.generationJobId &&
          (await this.queueManager.isGenerationJobCancelled?.(
            vid.generationJobId,
            vid.organizationId,
          ))
        ) {
          return { matched: false, organizationId: vid.organizationId };
        }
        vid.status = isCompleted ? 'completed' : 'failed';
        if (mediaUrl) vid.videoUrl = mediaUrl;
        if (thumbnailUrl) vid.thumbnailUrl = thumbnailUrl;
        await this.videoRepo.save(vid);
        return { matched: true, organizationId: vid.organizationId };
      }
    }

    return { matched: false };
  }

  private async updateJobAndVariantFromWebhook(params: {
    organizationId: string;
    generationJobId: string | null;
    externalTaskId: string;
    status: 'completed' | 'failed';
    mediaUrl: string | null;
    thumbnailUrl: string | null;
    source: string;
  }) {
    if (!params.generationJobId) return;
    if (
      await this.queueManager.isGenerationJobCancelled?.(
        params.generationJobId,
        params.organizationId,
      )
    ) {
      return;
    }

    const variant = await this.variantRepo.findOne({
      where: {
        organizationId: params.organizationId,
        generationJobId: params.generationJobId,
        externalTaskId: params.externalTaskId,
      },
    });

    if (variant) {
      variant.status = params.status;
      if (params.thumbnailUrl || params.mediaUrl) {
        variant.previewUrl = params.thumbnailUrl ?? params.mediaUrl;
      }
      await this.variantRepo.save(variant);

      await this.realtimeBus.publish({
        event: 'variant.progress',
        organizationId: params.organizationId,
        generationJobId: params.generationJobId,
        variantId: variant.id,
        status: params.status,
        providerSlug: params.source,
      });
      return;
    }

    await this.queueManager.updateGenerationJobProgress(
      params.generationJobId,
      params.organizationId,
      {
        status: params.status,
        progressPct: 100,
        currentStage: params.status,
        providerSlug: params.source,
        completedAt: new Date(),
        ...(params.mediaUrl
          ? { outputSummaryJson: { mediaUrl: params.mediaUrl, thumbnailUrl: params.thumbnailUrl } }
          : {}),
      },
    );
  }

  private async assertSafeWebhookUrl(rawUrl: string): Promise<string> {
    const parsed = await validateExternalUrl(rawUrl, {
      httpsOnly: true,
    });
    return parsed.toString();
  }

  private async sanitizeOptionalWebhookUrl(rawUrl: string | null | undefined): Promise<string | null> {
    if (!rawUrl || !rawUrl.trim()) return null;
    try {
      return await this.assertSafeWebhookUrl(rawUrl);
    } catch {
      return null;
    }
  }

  private async validateWebhookPayloadUrls(node: unknown, depth = 0): Promise<void> {
    if (depth > 5 || node == null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) {
        await this.validateWebhookPayloadUrls(item, depth + 1);
      }
      return;
    }

    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (typeof value === 'string') {
        const lower = key.toLowerCase();
        const isUrlKey =
          lower === 'url' ||
          lower.endsWith('_url') ||
          /^[a-z0-9]+Url$/.test(key);
        if (isUrlKey && value.trim()) {
          await this.assertSafeWebhookUrl(value);
        }
      } else if (value && typeof value === 'object') {
        await this.validateWebhookPayloadUrls(value, depth + 1);
      }
    }
  }

  private assertFreshWebhookTimestamp(rawTimestamp: string, sourceLabel: string): void {
    const trimmed = rawTimestamp.trim();
    let tsMs = Number.NaN;
    if (/^\d{10,13}$/.test(trimmed)) {
      const numeric = Number(trimmed);
      tsMs = trimmed.length <= 10 ? numeric * 1000 : numeric;
    } else {
      tsMs = Date.parse(trimmed);
    }
    if (!Number.isFinite(tsMs)) {
      throw new UnauthorizedException(`Invalid webhook timestamp for ${sourceLabel}.`);
    }
    const maxSkewMs = 5 * 60 * 1000;
    if (Math.abs(Date.now() - tsMs) > maxSkewMs) {
      throw new UnauthorizedException(`Stale webhook timestamp for ${sourceLabel}.`);
    }
  }

  private isValidPublicDomain(domain: string): boolean {
    if (
      !domain ||
      domain.length > 253 ||
      domain === 'localhost' ||
      domain.endsWith('.localhost') ||
      domain.endsWith('.local') ||
      domain.endsWith('.internal')
    ) {
      return false;
    }
    return /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(domain);
  }

  private readHeader(
    headers: Record<string, string | string[] | undefined>,
    name: string,
  ): string | undefined {
    const val = headers[name.toLowerCase()];
    if (Array.isArray(val)) return val[0];
    return typeof val === 'string' ? val : undefined;
  }
}

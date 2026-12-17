import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';
import type Stripe from 'stripe';
import { Repository } from 'typeorm';
import { decryptSecret } from '../../common/security/crypto.util';
import type { AuthConfig } from '../../config/configuration';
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
import { verifyHmacSha256Signature } from '../billing/billing-helpers.util';
import { StripeClientService } from '../billing/stripe-client.service';
import { GenerationQuotaService } from '../media-generation/generation-quota.service';
import { QueueManagerService } from '../queues/queue-manager.service';
import { QUEUE_NAMES, type WebhookJobPayload } from '../queues/queue.constants';
import { RealtimeBusService } from '../realtime/realtime-bus.service';

@Injectable()
export class WebhooksService {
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
    this.authConfig = configService.getOrThrow<AuthConfig>('auth');
  }

  async handleStripeWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    if (!rawBody || !signature) {
      throw new BadRequestException('Missing Stripe raw request body or stripe-signature header.');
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
    if (existing?.status === 'processed') {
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
    rawBody: Buffer,
    payload: Record<string, unknown>,
    headers: Record<string, string | string[] | undefined>,
  ) {
    const allowed: WebhookSource[] = ['heygen', 'creatify', 'shotstack', 'fal_ai'];
    if (!allowed.includes(source as WebhookSource)) {
      throw new BadRequestException(`Unsupported provider webhook source "${source}".`);
    }
    const webhookSource = source as WebhookSource;

    const provider = await this.providerRepo.findOne({ where: { slug: source } });
    let signatureValid = false;

    if (provider) {
      const secretSetting = await this.providerSettingRepo.findOne({
        where: { providerId: provider.id, settingKey: 'webhook_secret' },
      });
      if (secretSetting?.encryptedValue) {
        const secret = decryptSecret(
          secretSetting.encryptedValue,
          this.authConfig.tokenEncryptionKey,
        );
        const sigHeader =
          this.readHeader(headers, 'x-webhook-signature') ||
          this.readHeader(headers, 'x-signature') ||
          this.readHeader(headers, 'x-shotstack-signature') ||
          this.readHeader(headers, 'x-heygen-signature') ||
          this.readHeader(headers, 'x-fal-signature');

        signatureValid = verifyHmacSha256Signature(rawBody, sigHeader, secret, 'hex');
        if (!signatureValid) {
          throw new UnauthorizedException(`Invalid webhook signature for provider "${source}".`);
        }
      }
    }

    const externalEventId = String(
      payload.event_id ??
        payload.id ??
        payload.request_id ??
        payload.video_id ??
        `${source}_${Date.now()}`,
    ).slice(0, 160);

    const existing = await this.webhookRepo.findOne({
      where: { source: webhookSource, externalEventId },
    });
    if (existing?.status === 'processed') {
      return { received: true, deduplicated: true, eventId: externalEventId };
    }

    const eventType = String(payload.event_type ?? payload.type ?? payload.status ?? 'callback');
    const record =
      existing ??
      (await this.webhookRepo.save(
        this.webhookRepo.create({
          source: webhookSource,
          externalEventId,
          eventType: eventType.slice(0, 120),
          signatureValid,
          status: 'received',
          payloadJson: payload,
        }),
      ));

    const updated = await this.applyProviderCallback(webhookSource, payload);

    record.status = updated.matched ? 'processed' : 'ignored';
    record.processedAt = new Date();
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
      matched: updated.matched,
      webhookEventId: record.id,
    };
  }

  async handleShopifyWebhook(
    rawBody: Buffer,
    payload: Record<string, unknown>,
    headers: Record<string, string | string[] | undefined>,
  ) {
    const secret = this.stripeClient.getShopifyWebhookSecret();
    const hmacHeader = this.readHeader(headers, 'x-shopify-hmac-sha256');
    let signatureValid = false;

    if (secret) {
      signatureValid = verifyHmacSha256Signature(rawBody, hmacHeader, secret, 'base64');
      if (!signatureValid) {
        throw new UnauthorizedException('Invalid Shopify webhook HMAC signature.');
      }
    }

    const externalEventId =
      this.readHeader(headers, 'x-shopify-webhook-id') || `shopify_${Date.now()}`;
    const topic = this.readHeader(headers, 'x-shopify-topic') || 'unknown';
    const shopDomain = this.readHeader(headers, 'x-shopify-shop-domain') || '';

    const existing = await this.webhookRepo.findOne({
      where: { source: 'shopify', externalEventId },
    });
    if (existing?.status === 'processed') {
      return { received: true, deduplicated: true };
    }

    const record =
      existing ??
      (await this.webhookRepo.save(
        this.webhookRepo.create({
          source: 'shopify',
          externalEventId,
          eventType: topic.slice(0, 120),
          signatureValid,
          status: 'processing',
          payloadJson: { topic, shopDomain, payload },
        }),
      ));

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
    await this.webhookRepo.save(record);

    return { received: true, webhookEventId: record.id, topic };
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
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        await this.handleCheckoutCompleted(session);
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
      const credits = Number(meta.credits ?? 0);
      const existingPayment = await this.paymentRepo.findOne({
        where: { stripeCheckoutSessionId: session.id, organizationId },
      });

      if (existingPayment?.status === 'paid') {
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
            amountCents: session.amount_total ?? 0,
            currency: (session.currency ?? 'usd').toUpperCase(),
            creditsGranted: credits,
            status: 'paid',
            paidAt: new Date(),
          }),
        );
      }

      if (credits > 0) {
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
      }
      return;
    }

    if (session.mode === 'subscription' && meta.planId) {
      const stripeSubId =
        typeof session.subscription === 'string' ? session.subscription : session.subscription?.id;
      const stripeCustomerId =
        typeof session.customer === 'string' ? session.customer : session.customer?.id;

      let sub = await this.subRepo.findOne({ where: { organizationId } });
      if (!sub) {
        sub = this.subRepo.create({
          organizationId,
          planId: meta.planId,
          billingCycle: meta.billingCycle === 'annual' ? 'annual' : 'monthly',
          status: 'active',
        });
      } else {
        sub.planId = meta.planId;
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

  private async handleInvoicePaid(invoice: Stripe.Invoice): Promise<void> {
    const customerId =
      typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
    const subscriptionRef = invoice.parent?.subscription_details?.subscription;
    const stripeSubId =
      typeof subscriptionRef === 'string' ? subscriptionRef : subscriptionRef?.id;

    const sub = stripeSubId
      ? await this.subRepo.findOne({ where: { stripeSubscriptionId: stripeSubId }, relations: { plan: true } })
      : customerId
        ? await this.subRepo.findOne({ where: { stripeCustomerId: customerId }, relations: { plan: true } })
        : null;

    if (!sub) return;

    const existingInvoice = await this.paymentRepo.findOne({
      where: { stripeInvoiceId: invoice.id, organizationId: sub.organizationId },
    });
    if (existingInvoice?.status === 'paid') {
      return;
    }

    const shouldGrantCycleCredits =
      invoice.billing_reason === 'subscription_create' ||
      invoice.billing_reason === 'subscription_cycle';

    const creditsToGrant = shouldGrantCycleCredits && sub.plan ? sub.plan.monthlyCredits : 0;

    if (existingInvoice) {
      existingInvoice.status = 'paid';
      existingInvoice.paidAt = new Date();
      existingInvoice.invoiceUrl = invoice.hosted_invoice_url ?? existingInvoice.invoiceUrl;
      await this.paymentRepo.save(existingInvoice);
    } else {
      await this.paymentRepo.save(
        this.paymentRepo.create({
          organizationId: sub.organizationId,
          subscriptionId: sub.id,
          paymentType: 'subscription',
          stripeInvoiceId: invoice.id,
          description: sub.plan ? `${sub.plan.name} Plan Renewal` : 'Subscription Invoice',
          amountCents: invoice.amount_paid,
          currency: invoice.currency.toUpperCase(),
          creditsGranted: creditsToGrant,
          status: 'paid',
          invoiceUrl: invoice.hosted_invoice_url ?? null,
          paidAt: new Date(),
        }),
      );
    }

    sub.status = 'active';
    if (invoice.period_start) sub.currentPeriodStart = new Date(invoice.period_start * 1000);
    if (invoice.period_end) sub.currentPeriodEnd = new Date(invoice.period_end * 1000);
    await this.subRepo.save(sub);

    if (creditsToGrant > 0) {
      await this.quotaService.grantCreditsAtomic({
        organizationId: sub.organizationId,
        credits: creditsToGrant,
        action: `stripe_${invoice.billing_reason ?? 'invoice_paid'}`,
        metadataJson: { stripeInvoiceId: invoice.id },
      });
    }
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
        invoiceUrl: invoice.hosted_invoice_url ?? null,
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

    sub.status =
      eventType === 'customer.subscription.deleted'
        ? 'canceled'
        : (statusMap[stripeSub.status] ?? sub.status);
    sub.cancelAtPeriodEnd = stripeSub.cancel_at_period_end;
    sub.autoRenew = !stripeSub.cancel_at_period_end && sub.status !== 'canceled';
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
    if (stripePriceId) {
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

    const mediaUrl =
      typeof payload.url === 'string'
        ? payload.url
        : typeof payload.video_url === 'string'
          ? payload.video_url
          : null;
    const thumbnailUrl = typeof payload.thumbnail_url === 'string' ? payload.thumbnail_url : null;

    if (source === 'shotstack') {
      const render = await this.renderRepo.findOne({ where: { externalRenderId: externalId } });
      if (!render) return { matched: false };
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

    const variant = await this.variantRepo.findOne({
      where: {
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

  private readHeader(
    headers: Record<string, string | string[] | undefined>,
    name: string,
  ): string | undefined {
    const val = headers[name.toLowerCase()];
    if (Array.isArray(val)) return val[0];
    return typeof val === 'string' ? val : undefined;
  }
}

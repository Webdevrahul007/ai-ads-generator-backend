import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import Stripe from 'stripe';
import type { StripeConfig } from '../../config/configuration';
import type { BillingCycle, PricingPlanEntity } from '../../database/entities/billing.entities';

@Injectable()
export class StripeClientService {
  private readonly stripeConfig: StripeConfig;
  private readonly client: Stripe | null;

  constructor(
    configService: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(StripeClientService.name);
    this.stripeConfig = configService.getOrThrow<StripeConfig>('stripe');
    this.client = this.stripeConfig.secretKey
      ? new Stripe(this.stripeConfig.secretKey, {
          typescript: true,
        })
      : null;
  }

  isConfigured(): boolean {
    return Boolean(this.client);
  }

  isWebhookConfigured(): boolean {
    return Boolean(this.client && this.stripeConfig.webhookSecret);
  }

  getWebhookSecret(): string {
    return this.stripeConfig.webhookSecret;
  }

  getPaygMeterEventName(): string {
    return this.stripeConfig.paygMeterEventName;
  }

  getShopifyWebhookSecret(): string {
    return this.stripeConfig.shopifyWebhookSecret;
  }

  getSdk(): Stripe {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'Stripe is not configured yet (set STRIPE_SECRET_KEY in environment).',
      );
    }
    return this.client;
  }

  resolveStripePriceId(plan: PricingPlanEntity, billingCycle: BillingCycle): string | null {
    if (billingCycle === 'annual') {
      if (plan.stripeAnnualPriceId) return plan.stripeAnnualPriceId;
      if (plan.slug === 'starter') return this.stripeConfig.prices.starterAnnual || null;
      if (plan.slug === 'growth') return this.stripeConfig.prices.growthAnnual || null;
      if (plan.slug === 'agency') return this.stripeConfig.prices.agencyAnnual || null;
      return null;
    }

    if (plan.stripeMonthlyPriceId) return plan.stripeMonthlyPriceId;
    if (plan.slug === 'starter') return this.stripeConfig.prices.starterMonthly || null;
    if (plan.slug === 'growth') return this.stripeConfig.prices.growthMonthly || null;
    if (plan.slug === 'agency') return this.stripeConfig.prices.agencyMonthly || null;
    return null;
  }

  async ensureCustomer(params: {
    stripeCustomerId?: string | null;
    organizationId: string;
    organizationName: string;
    billingEmail: string;
  }): Promise<string> {
    const stripe = this.getSdk();
    if (params.stripeCustomerId) {
      return params.stripeCustomerId;
    }

    const customer = await stripe.customers.create({
      email: params.billingEmail,
      name: params.organizationName,
      metadata: { organizationId: params.organizationId },
    });
    return customer.id;
  }

  async createSubscriptionCheckoutSession(params: {
    customerId: string;
    organizationId: string;
    userId: string;
    plan: PricingPlanEntity;
    billingCycle: BillingCycle;
    successUrl: string;
    cancelUrl: string;
  }) {
    const stripe = this.getSdk();
    const configuredPriceId = this.resolveStripePriceId(params.plan, params.billingCycle);
    const unitAmountCents =
      params.billingCycle === 'annual'
        ? params.plan.annualPriceCents * 12
        : params.plan.monthlyPriceCents;

    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = configuredPriceId
      ? { price: configuredPriceId, quantity: 1 }
      : {
          price_data: {
            currency: 'usd',
            unit_amount: unitAmountCents,
            recurring: {
              interval: params.billingCycle === 'annual' ? 'year' : 'month',
            },
            product_data: {
              name: `AdCrex ${params.plan.name} (${params.billingCycle})`,
              description: `${params.plan.monthlyCredits} monthly AI credits`,
            },
          },
          quantity: 1,
        };

    return stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: params.customerId,
      client_reference_id: params.organizationId,
      allow_promotion_codes: true,
      line_items: [lineItem],
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
      metadata: {
        type: 'subscription',
        organizationId: params.organizationId,
        userId: params.userId,
        planId: params.plan.id,
        planSlug: params.plan.slug,
        billingCycle: params.billingCycle,
        monthlyCredits: String(params.plan.monthlyCredits),
      },
      subscription_data: {
        metadata: {
          organizationId: params.organizationId,
          planId: params.plan.id,
          planSlug: params.plan.slug,
          billingCycle: params.billingCycle,
        },
      },
    });
  }

  async createTopupCheckoutSession(params: {
    customerId: string;
    organizationId: string;
    userId: string;
    packId: string;
    label: string;
    credits: number;
    priceCents: number;
    successUrl: string;
    cancelUrl: string;
  }) {
    const stripe = this.getSdk();
    return stripe.checkout.sessions.create({
      mode: 'payment',
      customer: params.customerId,
      client_reference_id: params.organizationId,
      line_items: [
        {
          price_data: {
            currency: 'usd',
            unit_amount: params.priceCents,
            product_data: {
              name: `AdCrex Credit Top-Up (${params.label})`,
              description: `${params.credits} one-time AI generation credits`,
            },
          },
          quantity: 1,
        },
      ],
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
      metadata: {
        type: 'credit_topup',
        organizationId: params.organizationId,
        userId: params.userId,
        packId: params.packId,
        credits: String(params.credits),
        priceCents: String(params.priceCents),
      },
    });
  }

  async createBillingPortalSession(customerId: string, returnUrl: string) {
    const stripe = this.getSdk();
    return stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });
  }

  async previewSubscriptionProration(params: {
    customerId: string;
    stripeSubscriptionId: string;
    newPriceId: string;
  }) {
    const stripe = this.getSdk();
    const sub = await stripe.subscriptions.retrieve(params.stripeSubscriptionId);
    const currentItemId = sub.items.data[0]?.id;
    if (!currentItemId) {
      throw new ServiceUnavailableException('Stripe subscription has no billable item.');
    }

    return stripe.invoices.createPreview({
      customer: params.customerId,
      subscription: params.stripeSubscriptionId,
      subscription_details: {
        items: [{ id: currentItemId, price: params.newPriceId }],
        proration_behavior: 'create_prorations',
      },
    });
  }

  async switchSubscriptionPrice(params: {
    stripeSubscriptionId: string;
    newPriceId: string;
    prorate: boolean;
    prorationBehavior?: 'always_invoice' | 'create_prorations' | 'none';
    paymentBehavior?: 'error_if_incomplete' | 'pending_if_incomplete' | 'allow_incomplete';
    metadata: Record<string, string>;
  }) {
    const stripe = this.getSdk();
    const sub = await stripe.subscriptions.retrieve(params.stripeSubscriptionId);
    const currentItemId = sub.items.data[0]?.id;
    if (!currentItemId) {
      throw new ServiceUnavailableException('Stripe subscription has no billable item.');
    }

    const prorationBehavior =
      params.prorationBehavior ?? (params.prorate ? 'always_invoice' : 'none');

    return stripe.subscriptions.update(params.stripeSubscriptionId, {
      items: [{ id: currentItemId, price: params.newPriceId }],
      proration_behavior: prorationBehavior,
      payment_behavior: params.paymentBehavior ?? 'error_if_incomplete',
      metadata: params.metadata,
    });
  }

  async setSubscriptionCancelAtPeriodEnd(stripeSubscriptionId: string, cancelAtPeriodEnd: boolean) {
    const stripe = this.getSdk();
    return stripe.subscriptions.update(stripeSubscriptionId, {
      cancel_at_period_end: cancelAtPeriodEnd,
    });
  }

  async reportMeterUsage(params: {
    stripeCustomerId: string;
    quantity: number;
    identifier: string;
    timestampUnixSec?: number;
  }) {
    const stripe = this.getSdk();
    return stripe.billing.meterEvents.create({
      event_name: this.stripeConfig.paygMeterEventName,
      identifier: params.identifier,
      timestamp: params.timestampUnixSec ?? Math.floor(Date.now() / 1000),
      payload: {
        stripe_customer_id: params.stripeCustomerId,
        value: String(Math.max(1, Math.round(params.quantity))),
      },
    });
  }

  constructWebhookEvent(rawBody: Buffer, signature: string): Stripe.Event {
    const stripe = this.getSdk();
    if (!this.stripeConfig.webhookSecret) {
      throw new ServiceUnavailableException(
        'Stripe webhook secret is not configured (set STRIPE_WEBHOOK_SECRET).',
      );
    }
    return stripe.webhooks.constructEvent(rawBody, signature, this.stripeConfig.webhookSecret);
  }
}

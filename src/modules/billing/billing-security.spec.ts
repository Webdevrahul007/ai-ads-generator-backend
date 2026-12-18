import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import Stripe from 'stripe';
import { BillingService } from './billing.service';
import { WebhooksService } from '../webhooks/webhooks.service';
import { validateEnv } from '../../config/env.schema';
import { buildTypedConfig } from '../../config/configuration';

const TEST_WEBHOOK_SECRET = 'whsec_billing_security_test_secret_123456';

function makeTestConfigService() {
  const env = validateEnv({
    NODE_ENV: 'test',
    APP_URL: 'https://api.adcrex.test',
    FRONTEND_URL: 'https://app.adcrex.test',
    JWT_ACCESS_SECRET: 'test-access-secret-with-more-than-32-chars!!',
    JWT_REFRESH_SECRET: 'test-refresh-secret-with-more-than-32-chars!',
    TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    STRIPE_SECRET_KEY: 'sk_test_dummy_for_unit_tests',
    STRIPE_WEBHOOK_SECRET: TEST_WEBHOOK_SECRET,
  });
  const typed = buildTypedConfig(env);
  return {
    get: (k: string) => (typed as Record<string, unknown>)[k],
    getOrThrow: (k: string) => (typed as Record<string, unknown>)[k],
  };
}

class SimpleRepo<T extends Record<string, any>> {
  private seq = 1;
  constructor(public rows: T[] = []) {}

  create(partial: Partial<T>): T {
    return {
      id: partial.id ?? `id-${this.seq++}`,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      ...partial,
    } as unknown as T;
  }

  async save(entity: T): Promise<T> {
    if (!entity.id) {
      Object.assign(entity, this.create(entity));
    }
    const idx = this.rows.findIndex((r) => r.id === entity.id);
    if (idx >= 0) this.rows[idx] = entity;
    else this.rows.push(entity);
    return entity;
  }

  async find(opts?: { where?: Record<string, any> }): Promise<T[]> {
    if (!opts?.where) return [...this.rows];
    return this.rows.filter((r) => Object.entries(opts.where!).every(([k, v]) => r[k] === v));
  }

  async findOne(opts?: { where?: Record<string, any> | Array<Record<string, any>> }): Promise<T | null> {
    if (!opts?.where) return this.rows[0] ?? null;
    const clauses = Array.isArray(opts.where) ? opts.where : [opts.where];
    return (
      this.rows.find((r) =>
        clauses.some((clause) => Object.entries(clause).every(([k, v]) => r[k] === v)),
      ) ?? null
    );
  }

  async update(where: Record<string, any>, patch: Record<string, any>): Promise<void> {
    for (const row of this.rows) {
      if (Object.entries(where).every(([k, v]) => row[k] === v)) {
        Object.assign(row, patch);
      }
    }
  }
}

const silentLogger = {
  setContext: () => undefined,
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  debug: () => undefined,
};

function createHarness() {
  const orgRepo = new SimpleRepo<any>([
    { id: 'org-1', name: 'Acme Ads', creditBalance: 100, paygEnabled: false, paygSpendingCapCents: 0 },
  ]);
  const starterPlan = {
    id: 'plan-starter',
    slug: 'starter',
    name: 'Starter',
    monthlyPriceCents: 3900,
    annualPriceCents: 3100,
    monthlyCredits: 150,
    stripeMonthlyPriceId: 'price_starter_m',
    stripeAnnualPriceId: 'price_starter_y',
    isActive: true,
  };
  const agencyPlan = {
    id: 'plan-agency',
    slug: 'agency',
    name: 'Agency',
    monthlyPriceCents: 24900,
    annualPriceCents: 19900,
    monthlyCredits: 2000,
    stripeMonthlyPriceId: 'price_agency_m',
    stripeAnnualPriceId: 'price_agency_y',
    isActive: true,
  };
  const planRepo = new SimpleRepo<any>([starterPlan, agencyPlan]);
  const subRepo = new SimpleRepo<any>([]);
  const paymentRepo = new SimpleRepo<any>([]);
  const usageRepo = new SimpleRepo<any>([]);
  const adminSettingRepo = new SimpleRepo<any>([]);
  const flagRepo = new SimpleRepo<any>([]);
  const webhookRepo = new SimpleRepo<any>([]);
  const providerRepo = new SimpleRepo<any>([]);
  const providerSettingRepo = new SimpleRepo<any>([]);
  const videoRepo = new SimpleRepo<any>([]);
  const renderRepo = new SimpleRepo<any>([]);
  const ugcRepo = new SimpleRepo<any>([]);
  const variantRepo = new SimpleRepo<any>([]);

  const grantedActions: Array<{ credits: number; action: string }> = [];
  const quotaService = {
    grantCreditsAtomic: async (params: { organizationId: string; credits: number; action: string }) => {
      const org = await orgRepo.findOne({ where: { id: params.organizationId } });
      org.creditBalance += params.credits;
      grantedActions.push({ credits: params.credits, action: params.action });
      return { newBalance: org.creditBalance };
    },
  };

  const switchCalls: Array<Record<string, any>> = [];
  const stripeSdk = new Stripe('sk_test_dummy');
  const stripeClient = {
    isConfigured: () => true,
    isWebhookConfigured: () => true,
    resolveStripePriceId: (plan: any, cycle: string) =>
      cycle === 'annual' ? plan.stripeAnnualPriceId : plan.stripeMonthlyPriceId,
    switchSubscriptionPrice: async (params: Record<string, any>) => {
      switchCalls.push(params);
      return { id: params.stripeSubscriptionId, status: 'active' };
    },
    setSubscriptionCancelAtPeriodEnd: async () => ({}),
    constructWebhookEvent: (rawBody: Buffer, sig: string) =>
      stripeSdk.webhooks.constructEvent(rawBody, sig, TEST_WEBHOOK_SECRET),
  };

  const cfg = makeTestConfigService();
  const billingService = new BillingService(
    {} as any,
    orgRepo as any,
    planRepo as any,
    subRepo as any,
    paymentRepo as any,
    usageRepo as any,
    adminSettingRepo as any,
    flagRepo as any,
    stripeClient as any,
    quotaService as any,
    { enqueue: async () => null } as any,
    silentLogger as any,
    cfg as any,
  );

  const webhooksService = new WebhooksService(
    webhookRepo as any,
    orgRepo as any,
    planRepo as any,
    subRepo as any,
    paymentRepo as any,
    providerRepo as any,
    providerSettingRepo as any,
    videoRepo as any,
    renderRepo as any,
    ugcRepo as any,
    variantRepo as any,
    stripeClient as any,
    quotaService as any,
    { enqueue: async () => null, updateGenerationJobProgress: async () => undefined } as any,
    { publish: async () => undefined } as any,
    silentLogger as any,
    cfg as any,
  );

  return {
    orgRepo,
    planRepo,
    subRepo,
    paymentRepo,
    starterPlan,
    agencyPlan,
    grantedActions,
    switchCalls,
    stripeSdk,
    billingService,
    webhooksService,
  };
}

function signStripeEvent(stripeSdk: Stripe, eventObj: Record<string, unknown>) {
  const payload = JSON.stringify(eventObj);
  const sig = stripeSdk.webhooks.generateTestHeaderString({
    payload,
    secret: TEST_WEBHOOK_SECRET,
  });
  return { rawBody: Buffer.from(payload, 'utf8'), sig };
}

test('unpaid billing profile cannot self-activate or mint upgrade credits', async () => {
  const h = createHarness();

  const sub = await h.billingService.updateBillingProfile('org-1', 'user-1', {
    billingEmail: 'finance@acme.test',
  });
  assert.equal(sub.status, 'incomplete');
  assert.equal(sub.autoRenew, false);

  await assert.rejects(
    () =>
      h.billingService.changeSubscriptionPlan('org-1', 'user-1', {
        planSlug: 'agency',
        billingCycle: 'monthly',
        prorate: true,
      }),
    /active paid Stripe subscription/i,
  );
  assert.equal(h.grantedActions.length, 0);
  assert.equal((await h.orgRepo.findOne({ where: { id: 'org-1' } }))!.creditBalance, 100);
});

test('plan upgrade calls Stripe with error_if_incomplete and grants prorated credits only on invoice.paid', async () => {
  const h = createHarness();
  const now = new Date();
  const start = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000);
  const end = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);

  await h.subRepo.save(
    h.subRepo.create({
      id: 'sub-1',
      organizationId: 'org-1',
      planId: h.starterPlan.id,
      plan: h.starterPlan,
      billingCycle: 'monthly',
      status: 'active',
      stripeCustomerId: 'cus_1',
      stripeSubscriptionId: 'sub_stripe_1',
      currentPeriodStart: start,
      currentPeriodEnd: end,
    }),
  );
  await h.paymentRepo.save(
    h.paymentRepo.create({
      organizationId: 'org-1',
      subscriptionId: 'sub-1',
      paymentType: 'subscription',
      stripeInvoiceId: 'in_initial_1',
      amountCents: 3900,
      currency: 'USD',
      creditsGranted: 150,
      status: 'paid',
      paidAt: start,
    }),
  );

  // Cannot bypass upgrade invoice via prorate=false
  await assert.rejects(
    () =>
      h.billingService.changeSubscriptionPlan('org-1', 'user-1', {
        planSlug: 'agency',
        billingCycle: 'monthly',
        prorate: false,
      }),
    /cannot disable proration/i,
  );

  const upgradeRes = await h.billingService.changeSubscriptionPlan('org-1', 'user-1', {
    planSlug: 'agency',
    billingCycle: 'monthly',
    prorate: true,
  });

  // HTTP endpoint must NOT mint credits or promote plan before verified invoice.paid webhook
  assert.equal(upgradeRes.proratedCreditsGranted, 0);
  assert.equal(upgradeRes.pendingPaymentVerification, true);
  assert.equal(h.grantedActions.length, 0);
  assert.equal(h.switchCalls[0]?.paymentBehavior, 'error_if_incomplete');
  assert.equal(h.switchCalls[0]?.prorationBehavior, 'always_invoice');
  assert.equal((await h.subRepo.findOne({ where: { id: 'sub-1' } }))!.planId, h.starterPlan.id);

  // Incomplete lifecycle update must not upgrade planId either
  const incompleteEvt = signStripeEvent(h.stripeSdk, {
    id: 'evt_sub_incomplete',
    object: 'event',
    type: 'customer.subscription.updated',
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: 'sub_stripe_1',
        status: 'incomplete',
        cancel_at_period_end: false,
        items: { data: [{ price: { id: 'price_agency_m' } }] },
      },
    },
  });
  await h.webhooksService.handleStripeWebhook(incompleteEvt.rawBody, incompleteEvt.sig);
  assert.equal((await h.subRepo.findOne({ where: { id: 'sub-1' } }))!.planId, h.starterPlan.id);

  // Now verified invoice.paid arrives for the upgrade -> plan updates and prorated credits grant once
  const invoicePaidEvt = signStripeEvent(h.stripeSdk, {
    id: 'evt_inv_upgrade_paid',
    object: 'event',
    type: 'invoice.paid',
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: 'in_upgrade_1',
        status: 'paid',
        billing_reason: 'subscription_update',
        customer: 'cus_1',
        amount_paid: 10500,
        currency: 'usd',
        period_start: Math.floor(start.getTime() / 1000),
        period_end: Math.floor(end.getTime() / 1000),
        parent: {
          subscription_details: {
            subscription: 'sub_stripe_1',
            metadata: h.switchCalls[0].metadata,
          },
        },
        lines: {
          data: [
            {
              amount: 10500,
              pricing: { price_details: { price: 'price_agency_m' } },
            },
          ],
        },
      },
    },
  });

  await h.webhooksService.handleStripeWebhook(invoicePaidEvt.rawBody, invoicePaidEvt.sig);
  const subAfter = await h.subRepo.findOne({ where: { id: 'sub-1' } });
  const orgAfter = await h.orgRepo.findOne({ where: { id: 'org-1' } });
  assert.equal(subAfter!.planId, h.agencyPlan.id);
  assert.equal(subAfter!.status, 'active');
  assert.ok(orgAfter!.creditBalance > 100);
  const balanceAfterFirst = orgAfter!.creditBalance;

  // Replay with a new Stripe event ID for the same invoice must not double-grant
  const replayInvoiceEvt = signStripeEvent(h.stripeSdk, {
    id: 'evt_inv_upgrade_paid_replay',
    object: 'event',
    type: 'invoice.paid',
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: 'in_upgrade_1',
        status: 'paid',
        billing_reason: 'subscription_update',
        customer: 'cus_1',
        amount_paid: 10500,
        currency: 'usd',
        parent: {
          subscription_details: {
            subscription: 'sub_stripe_1',
            metadata: h.switchCalls[0].metadata,
          },
        },
      },
    },
  });
  await h.webhooksService.handleStripeWebhook(replayInvoiceEvt.rawBody, replayInvoiceEvt.sig);
  assert.equal((await h.orgRepo.findOne({ where: { id: 'org-1' } }))!.creditBalance, balanceAfterFirst);
});

test('checkout.session.completed requires payment_status=paid; async_payment_succeeded fulfills once', async () => {
  const h = createHarness();
  await h.paymentRepo.save(
    h.paymentRepo.create({
      id: 'pay-1',
      organizationId: 'org-1',
      paymentType: 'credit_topup',
      stripeCheckoutSessionId: 'cs_async_1',
      description: 'Topup 500',
      amountCents: 4900,
      currency: 'USD',
      creditsGranted: 500,
      status: 'pending',
    }),
  );

  // 1) checkout.session.completed with payment_status: 'unpaid' -> must not grant credits
  const unpaidCheckout = signStripeEvent(h.stripeSdk, {
    id: 'evt_cs_unpaid',
    object: 'event',
    type: 'checkout.session.completed',
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: 'cs_async_1',
        mode: 'payment',
        payment_status: 'unpaid',
        amount_total: 4900,
        currency: 'usd',
        metadata: { type: 'credit_topup', organizationId: 'org-1', credits: '500' },
      },
    },
  });
  await h.webhooksService.handleStripeWebhook(unpaidCheckout.rawBody, unpaidCheckout.sig);
  assert.equal((await h.orgRepo.findOne({ where: { id: 'org-1' } }))!.creditBalance, 100);
  assert.equal((await h.paymentRepo.findOne({ where: { id: 'pay-1' } }))!.status, 'pending');

  // 2) async_payment_succeeded with payment_status: 'paid' -> grants 500 credits once
  const asyncPaid = signStripeEvent(h.stripeSdk, {
    id: 'evt_cs_async_paid',
    object: 'event',
    type: 'checkout.session.async_payment_succeeded',
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: 'cs_async_1',
        mode: 'payment',
        payment_status: 'paid',
        amount_total: 4900,
        currency: 'usd',
        payment_intent: 'pi_async_1',
        metadata: { type: 'credit_topup', organizationId: 'org-1', credits: '500' },
      },
    },
  });
  await h.webhooksService.handleStripeWebhook(asyncPaid.rawBody, asyncPaid.sig);
  assert.equal((await h.orgRepo.findOne({ where: { id: 'org-1' } }))!.creditBalance, 600);
  assert.equal((await h.paymentRepo.findOne({ where: { id: 'pay-1' } }))!.status, 'paid');

  // 3) unpaid subscription checkout must not activate subscription
  const unpaidSubCheckout = signStripeEvent(h.stripeSdk, {
    id: 'evt_sub_cs_unpaid',
    object: 'event',
    type: 'checkout.session.completed',
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: 'cs_sub_unpaid_1',
        mode: 'subscription',
        payment_status: 'unpaid',
        customer: 'cus_new',
        subscription: 'sub_new',
        amount_total: 24900,
        metadata: {
          type: 'subscription',
          organizationId: 'org-1',
          planId: h.agencyPlan.id,
          billingCycle: 'monthly',
        },
      },
    },
  });
  await h.webhooksService.handleStripeWebhook(unpaidSubCheckout.rawBody, unpaidSubCheckout.sig);
  assert.equal(await h.subRepo.findOne({ where: { organizationId: 'org-1' } }), null);
});

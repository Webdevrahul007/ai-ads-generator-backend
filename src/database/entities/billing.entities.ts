import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseAuditEntity, SoftDeletableAuditEntity } from './base.entity';
import { OrganizationEntity, UserEntity } from './identity.entities';
import { GenerationJobEntity } from './media-generation.entities';
import type { ProviderCapability } from './platform-admin.entities';

export type BillingCycle = 'monthly' | 'annual';
export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' | 'incomplete';
export type PaymentType = 'subscription' | 'credit_topup' | 'payg_overage' | 'refund';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

@Entity({ name: 'pricing_plans' })
export class PricingPlanEntity extends BaseAuditEntity {
  @Index('ux_pricing_plans_slug', { unique: true })
  @Column({ type: 'varchar', length: 48 })
  slug: string;

  @Column({ type: 'varchar', length: 80 })
  name: string;

  @Column({ type: 'varchar', length: 255 })
  subtitle: string;

  @Column({ name: 'monthly_price_cents', type: 'int' })
  monthlyPriceCents: number;

  @Column({ name: 'annual_price_cents', type: 'int' })
  annualPriceCents: number;

  @Column({ name: 'monthly_credits', type: 'int' })
  monthlyCredits: number;

  @Column({ name: 'credits_badge', type: 'varchar', length: 64 })
  creditsBadge: string;

  @Column({ name: 'features_json', type: 'json' })
  featuresJson: string[];

  @Column({ name: 'is_highlighted', type: 'boolean', default: false })
  isHighlighted: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'stripe_monthly_price_id', type: 'varchar', length: 120, nullable: true })
  stripeMonthlyPriceId: string | null;

  @Column({ name: 'stripe_annual_price_id', type: 'varchar', length: 120, nullable: true })
  stripeAnnualPriceId: string | null;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder: number;
}

@Entity({ name: 'subscriptions' })
export class SubscriptionEntity extends SoftDeletableAuditEntity {
  @Index('ux_subscriptions_org_id', { unique: true })
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ name: 'plan_id', type: 'char', length: 36 })
  planId: string;

  @ManyToOne(() => PricingPlanEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'plan_id' })
  plan: PricingPlanEntity;

  @Column({ name: 'billing_cycle', type: 'enum', enum: ['monthly', 'annual'], default: 'monthly' })
  billingCycle: BillingCycle;

  @Index('idx_subscriptions_status')
  @Column({
    type: 'enum',
    enum: ['trialing', 'active', 'past_due', 'canceled', 'incomplete'],
    default: 'active',
  })
  status: SubscriptionStatus;

  @Column({ name: 'stripe_customer_id', type: 'varchar', length: 120, nullable: true })
  stripeCustomerId: string | null;

  @Index('ux_subscriptions_stripe_sub_id', { unique: true })
  @Column({ name: 'stripe_subscription_id', type: 'varchar', length: 120, nullable: true })
  stripeSubscriptionId: string | null;

  @Column({ name: 'current_period_start', type: 'datetime', precision: 3, nullable: true })
  currentPeriodStart: Date | null;

  @Column({ name: 'current_period_end', type: 'datetime', precision: 3, nullable: true })
  currentPeriodEnd: Date | null;

  @Column({ name: 'auto_renew', type: 'boolean', default: true })
  autoRenew: boolean;

  @Column({ name: 'cancel_at_period_end', type: 'boolean', default: false })
  cancelAtPeriodEnd: boolean;

  @Column({ name: 'canceled_at', type: 'datetime', precision: 3, nullable: true })
  canceledAt: Date | null;

  @Column({ name: 'card_brand', type: 'varchar', length: 32, nullable: true })
  cardBrand: string | null;

  @Column({ name: 'card_last4', type: 'varchar', length: 4, nullable: true })
  cardLast4: string | null;

  @Column({ name: 'card_expiry', type: 'varchar', length: 16, nullable: true })
  cardExpiry: string | null;

  @Column({ name: 'billing_email', type: 'varchar', length: 255, nullable: true })
  billingEmail: string | null;

  @Column({ name: 'company_name', type: 'varchar', length: 160, nullable: true })
  companyName: string | null;

  @Column({ name: 'tax_id', type: 'varchar', length: 64, nullable: true })
  taxId: string | null;
}

@Entity({ name: 'payment_history' })
export class PaymentHistoryEntity extends BaseAuditEntity {
  @Index('idx_payment_history_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ name: 'subscription_id', type: 'char', length: 36, nullable: true })
  subscriptionId: string | null;

  @ManyToOne(() => SubscriptionEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'subscription_id' })
  subscription: SubscriptionEntity | null;

  @Column({
    name: 'payment_type',
    type: 'enum',
    enum: ['subscription', 'credit_topup', 'payg_overage', 'refund'],
  })
  paymentType: PaymentType;

  @Index('idx_payment_history_stripe_invoice')
  @Column({ name: 'stripe_invoice_id', type: 'varchar', length: 120, nullable: true })
  stripeInvoiceId: string | null;

  @Column({ name: 'stripe_payment_intent_id', type: 'varchar', length: 120, nullable: true })
  stripePaymentIntentId: string | null;

  @Column({ name: 'stripe_checkout_session_id', type: 'varchar', length: 160, nullable: true })
  stripeCheckoutSessionId: string | null;

  @Column({ type: 'varchar', length: 255 })
  description: string;

  @Column({ name: 'amount_cents', type: 'int' })
  amountCents: number;

  @Column({ type: 'varchar', length: 8, default: 'USD' })
  currency: string;

  @Column({ name: 'credits_granted', type: 'int', default: 0 })
  creditsGranted: number;

  @Column({
    type: 'enum',
    enum: ['pending', 'paid', 'failed', 'refunded'],
    default: 'pending',
  })
  status: PaymentStatus;

  @Column({ name: 'invoice_url', type: 'varchar', length: 1024, nullable: true })
  invoiceUrl: string | null;

  @Column({ name: 'paid_at', type: 'datetime', precision: 3, nullable: true })
  paidAt: Date | null;
}

@Entity({ name: 'usage_logs' })
export class UsageLogEntity extends BaseAuditEntity {
  @Index('idx_usage_logs_org_created')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ name: 'user_id', type: 'char', length: 36, nullable: true })
  userId: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity | null;

  @Index('idx_usage_logs_gen_job_id')
  @Column({ name: 'generation_job_id', type: 'char', length: 36, nullable: true })
  generationJobId: string | null;

  @ManyToOne(() => GenerationJobEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'generation_job_id' })
  generationJob: GenerationJobEntity | null;

  @Column({ name: 'provider_slug', type: 'varchar', length: 64 })
  providerSlug: string;

  @Column({
    type: 'enum',
    enum: ['image', 'video', 'render', 'ugc', 'llm', 'export'],
  })
  capability: ProviderCapability | 'export';

  @Column({ type: 'varchar', length: 120 })
  action: string;

  @Column({ name: 'credits_delta', type: 'int' })
  creditsDelta: number;

  @Column({ name: 'balance_after', type: 'int' })
  balanceAfter: number;

  @Column({ name: 'provider_cost_microcents', type: 'bigint', default: 0 })
  providerCostMicrocents: string;

  @Column({ name: 'billable_amount_cents', type: 'int', default: 0 })
  billableAmountCents: number;

  @Column({ name: 'units_consumed', type: 'decimal', precision: 12, scale: 4, default: '1.0000' })
  unitsConsumed: string;

  @Column({ name: 'unit_type', type: 'varchar', length: 40, default: 'job' })
  unitType: string;

  @Column({ name: 'metadata_json', type: 'json', nullable: true })
  metadataJson: Record<string, unknown> | null;
}

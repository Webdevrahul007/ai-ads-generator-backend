import { Link, useNavigate } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { PRICING_TIERS } from '../assets/catalog';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import type { UpgradePlanId } from '../types';
import { calculateCreditUsagePercent, getPlanDisplayPrice } from '../utils';

export function PricingPlansPage() {
  const navigate = useNavigate();
  const {
    subscription,
    setBillingCycle,
    purchasePlan,
    buyExtraCredits,
    showToast,
  } = useAdCrexStore();

  const handleBuyPlan = (planId: UpgradePlanId) => {
    const outcome = purchasePlan(planId, subscription.billingCycle);
    navigate({
      to: outcome === 'failed' ? '/payment/failed' : '/payment/success',
    });
  };

  const isAnnual = subscription.billingCycle === 'annual';
  const usagePercent = calculateCreditUsagePercent(
    subscription.creditsRemaining,
    subscription.creditsTotal,
  );

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1280px] w-full mx-auto flex flex-col gap-7">
      {/* Header + Billing Toggle */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            Pricing &amp; Plans
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Scale your UGC, AI image, and video ad output with predictable monthly credits.
          </p>
        </div>

        <div className="inline-flex items-center rounded-full bg-light-surface-card border border-light-outline-variant p-1 self-start md:self-auto shrink-0">
          <button
            id="bill-monthly"
            type="button"
            onClick={() => setBillingCycle('monthly')}
            className={`rounded-full px-3 sm:px-4 py-1.5 font-body text-label-md whitespace-nowrap transition-colors ${
              !isAnnual
                ? 'bg-pastel-yellow border border-light-primary text-light-on-surface'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Monthly
          </button>
          <button
            id="bill-annual"
            type="button"
            onClick={() => setBillingCycle('annual')}
            className={`rounded-full px-3 sm:px-4 py-1.5 font-body text-label-md whitespace-nowrap transition-colors ${
              isAnnual
                ? 'bg-pastel-yellow border border-light-primary text-light-on-surface'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Annual · Save 20%
          </button>
        </div>
      </section>

      {/* Current Usage Banner */}
      <section className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex flex-col gap-2 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-headline text-headline-sm text-light-on-surface">
              {subscription.planName}
            </span>
            <span className="rounded-full bg-pastel-mint px-2.5 py-0.5 font-body text-label-sm text-success">
              Active
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-label-sm font-body text-light-on-surface-variant">
            <span className="tabular-nums">
              {subscription.creditsRemaining.toLocaleString()} of{' '}
              {subscription.creditsTotal.toLocaleString()} credits remaining
            </span>
            <span>Renews {subscription.nextBillingDate}</span>
          </div>
          <div className="h-2.5 rounded-full bg-light-surface-container overflow-hidden">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${usagePercent}%` }}
            />
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/manage-plan"
            className="rounded-full bg-light-surface-container border border-light-outline-variant px-4 py-2 font-body text-label-md text-light-on-surface whitespace-nowrap hover:bg-pastel-yellow/50 transition-colors"
          >
            Manage Billing
          </Link>
        </div>
      </section>

      {/* 3 Pricing Tiers */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch">
        {PRICING_TIERS.map((tier) => {
          const isCurrent = subscription.planId === tier.id;
          const displayPrice = getPlanDisplayPrice(
            tier.monthlyPrice,
            tier.annualPrice,
            subscription.billingCycle,
          );
          return (
            <article
              key={tier.id}
              className={`rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-6 ${
                isCurrent
                  ? 'bg-pastel-yellow/35 border-2 border-light-primary'
                  : 'bg-light-surface-card border border-light-outline-variant'
              }`}
            >
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-headline text-headline-sm text-light-on-surface">
                    {tier.name}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-body text-label-sm whitespace-nowrap shrink-0 ${
                      isCurrent
                        ? 'bg-light-primary text-light-on-primary'
                        : tier.id === 'agency'
                        ? 'bg-pastel-blue text-light-on-surface'
                        : 'bg-light-surface-container text-light-on-surface-variant'
                    }`}
                  >
                    {isCurrent ? 'Current Plan' : tier.creditsBadge}
                  </span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="price-val font-headline text-display-md text-light-on-surface tabular-nums">
                    ${displayPrice}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    / month
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {tier.subtitle}
                </p>
                <ul className="flex flex-col gap-2.5 pt-2 border-t border-light-outline-variant font-body text-body-sm text-light-on-surface">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-success shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {isCurrent ? (
                <button
                  type="button"
                  disabled
                  className="rounded-full bg-light-surface-card border border-light-primary py-2.5 font-body text-label-md text-light-on-surface cursor-default"
                >
                  Active Plan
                </button>
              ) : tier.id === 'agency' ? (
                <button
                  type="button"
                  onClick={() => handleBuyPlan(tier.id)}
                  className="rounded-full bg-light-primary text-light-on-primary py-2.5 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5"
                >
                  Upgrade to Agency
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleBuyPlan(tier.id)}
                  className="rounded-full bg-light-surface-container border border-light-outline-variant py-2.5 font-body text-label-md text-light-on-surface hover:bg-light-surface transition-colors"
                >
                  Switch to {tier.name}
                </button>
              )}
            </article>
          );
        })}
      </section>

      {/* Credit Top-Up + Invoices */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl bg-light-surface-card border border-light-outline-variant p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-body-lg text-light-on-surface">
              Need extra credits this month?
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Add 250 one-time credits for $29 (never expires).
            </p>
          </div>
          <button
            type="button"
            onClick={() => buyExtraCredits(250, '$29.00')}
            className="self-start sm:self-auto shrink-0 rounded-full bg-pastel-yellow border border-light-primary px-4 py-2 font-body text-label-md text-light-on-surface whitespace-nowrap transition-transform duration-state-change hover:-translate-y-0.5"
          >
            Buy +250
          </button>
        </div>

        <div className="rounded-xl bg-light-surface-card border border-light-outline-variant p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-body-lg text-light-on-surface">
              Latest invoice · {subscription.invoices[0]?.date ?? 'Dec 8, 2026'}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              {subscription.planName} · {subscription.invoices[0]?.amount ?? '$89.00'} · Paid
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              showToast(`Downloaded receipt PDF (${subscription.invoices[0]?.date ?? 'Dec 2026'})`)
            }
            className="self-start sm:self-auto shrink-0 rounded-full bg-light-surface-container border border-light-outline-variant px-4 py-2 font-body text-label-md text-light-on-surface whitespace-nowrap hover:bg-light-surface transition-colors"
          >
            Receipt
          </button>
        </div>
      </section>
    </main>
  );
}

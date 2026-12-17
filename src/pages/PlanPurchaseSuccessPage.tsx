import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Check, CheckCircle2, Lock, ReceiptText, Sparkles } from 'lucide-react';
import { CheckoutOutcomeHeader } from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import { buildPlanPurchaseSuccessOutcome, getPlanOutcomePerks } from '../utils';

export function PlanPurchaseSuccessPage() {
  const { subscription, lastPurchaseOutcome, showToast } = useAdCrexStore();
  const [receiptSent, setReceiptSent] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const outcome =
    lastPurchaseOutcome?.status === 'success'
      ? lastPurchaseOutcome
      : buildPlanPurchaseSuccessOutcome({
          planId: subscription.planId,
          billingCycle: subscription.billingCycle,
          previousPlanName: subscription.planName,
          cardBrand: subscription.cardBrand,
          cardLast4: subscription.cardLast4,
          companyName: subscription.companyName,
          billingEmail: subscription.billingEmail,
          autoRenew: subscription.autoRenew,
        });

  const perks = getPlanOutcomePerks(outcome.planId);
  const billingSummary = `${outcome.billingCycle === 'annual' ? 'Annual' : 'Monthly'} billing · ${
    outcome.autoRenew ? 'Auto-renew enabled' : 'Auto-renew paused'
  }`;

  const handleSendReceipt = () => {
    setReceiptSent(true);
    showToast(`Receipt ${outcome.invoiceId} sent to ${outcome.billingEmail}`);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setReceiptSent(false);
      timerRef.current = null;
    }, 2500);
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-light-surface text-light-on-surface font-body antialiased selection:bg-pastel-yellow selection:text-light-on-surface">
      <CheckoutOutcomeHeader secondaryLinkLabel="Manage Plan" />

      <main className="flex-1 px-4 sm:px-6 lg:px-10 py-8 sm:py-10 lg:py-14 flex items-center justify-center">
        <div className="w-full max-w-[680px] flex flex-col gap-6">
          {/* Confirmation Hero */}
          <section
            aria-label="Payment confirmation"
            className="flex flex-col items-center text-center gap-3"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-pastel-mint border border-light-outline-variant px-4 py-1.5">
              <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
              <span className="font-body text-label-md text-success">Payment Confirmed</span>
            </div>

            <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface text-balance">
              Welcome to {outcome.planName}
            </h1>

            <p className="max-w-prose font-body text-body-md text-light-on-surface-variant text-pretty">
              We’ve added{' '}
              <span className="font-medium text-light-on-surface tabular-nums">
                {outcome.creditsUnlocked.toLocaleString()}
              </span>{' '}
              monthly ad credits to{' '}
              <span className="font-medium text-light-on-surface">{outcome.companyName}</span> and
              emailed your receipt to{' '}
              <span className="font-medium text-light-on-surface break-words">
                {outcome.billingEmail}
              </span>
              .
            </p>
          </section>

          {/* Order & Subscription Summary Card */}
          <section
            aria-label="Order summary"
            className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-7 shadow-sm flex flex-col gap-6"
          >
            {/* Active Plan Banner */}
            <div className="rounded-lg bg-pastel-yellow/35 border border-light-primary p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-headline text-headline-sm text-light-on-surface">
                    {outcome.planName}
                  </span>
                  <span className="rounded-full bg-pastel-mint px-2.5 py-0.5 font-body text-label-sm text-success whitespace-nowrap">
                    Active Now
                  </span>
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {billingSummary}
                </span>
              </div>

              <div className="flex sm:flex-col items-baseline sm:items-end justify-between gap-1 shrink-0">
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {outcome.amountFormatted}
                </span>
                <span className="font-body text-label-sm text-success tabular-nums">
                  +{outcome.creditsUnlocked.toLocaleString()} credits unlocked
                </span>
              </div>
            </div>

            {/* Transaction Details Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-light-outline-variant">
              <div className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-outline">Invoice ID</span>
                <span className="font-body text-label-md text-light-on-surface tabular-nums">
                  {outcome.invoiceId}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-outline">Payment method</span>
                <span className="font-body text-label-md text-light-on-surface tabular-nums">
                  {outcome.cardBrand} •••• {outcome.cardLast4}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-outline">Paid on</span>
                <span className="font-body text-label-md text-light-on-surface tabular-nums">
                  {outcome.paidOrAttemptedAt}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-outline">Next renewal</span>
                <span className="font-body text-label-md text-light-on-surface tabular-nums">
                  {outcome.nextRenewalDate}
                </span>
              </div>
            </div>

            {/* What's Unlocked */}
            <div className="flex flex-col gap-3">
              <h2 className="font-body text-label-md text-light-on-surface">
                Included in your workspace right now
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {perks.map((perk) => (
                  <div
                    key={perk}
                    className="rounded-lg bg-light-surface border border-light-outline-variant p-3.5 flex items-start gap-2.5"
                  >
                    <Check className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {perk}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Primary & Secondary Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link
                to="/"
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-6 py-3.5 font-body text-label-lg transition-transform duration-state-change hover:-translate-y-0.5"
              >
                <span>Start Creating Ads</span>
                <Sparkles className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              </Link>

              <button
                id="receipt-btn"
                type="button"
                onClick={handleSendReceipt}
                className={`inline-flex items-center justify-center gap-2 rounded-full border border-light-outline-variant px-5 py-3.5 font-body text-label-lg transition-colors whitespace-nowrap ${
                  receiptSent
                    ? 'bg-pastel-mint text-success border-success/40'
                    : 'bg-light-surface-container text-light-on-surface hover:bg-pastel-yellow'
                }`}
              >
                <ReceiptText className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span>{receiptSent ? 'Receipt Sent to Email' : 'View Receipt'}</span>
              </button>
            </div>
          </section>

          {/* Trust Footer Note */}
          <div className="flex flex-wrap items-center justify-center gap-2 font-body text-body-sm text-light-on-surface-variant text-center">
            <Lock className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
            <span>
              Secured by Stripe · Need a custom VAT invoice?{' '}
              <Link to="/manage-plan" className="underline text-light-on-surface hover:text-accent">
                Update billing details
              </Link>
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}

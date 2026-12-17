import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import {
  AlertCircle,
  ArrowLeft,
  CreditCard,
  Headphones,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { CheckoutOutcomeHeader } from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import { buildPlanPurchaseFailedOutcome } from '../utils';

export function PlanPurchaseFailedPage() {
  const navigate = useNavigate();
  const { subscription, lastPurchaseOutcome, retryFailedPlanPurchase } = useAdCrexStore();
  const [retrying, setRetrying] = useState(false);
  const retryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
  }, []);

  const outcome =
    lastPurchaseOutcome?.status === 'failed'
      ? lastPurchaseOutcome
      : buildPlanPurchaseFailedOutcome({
          attemptedPlanId: 'growth',
          billingCycle: 'monthly',
          existingPlanName:
            subscription.planId === 'growth' ? 'Starter Plan' : subscription.planName,
          cardBrand: subscription.cardBrand,
          cardLast4: subscription.cardLast4,
          companyName: subscription.companyName,
          billingEmail: subscription.billingEmail,
        });

  const attemptedPlanLabel = `${outcome.planName.replace(/ Plan$/, '')} · ${
    outcome.billingCycle === 'annual' ? 'Annual' : 'Monthly'
  }`;

  const handleRetryPayment = () => {
    if (retrying) return;
    setRetrying(true);
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
    }
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null;
      const result = retryFailedPlanPurchase();
      setRetrying(false);
      if (result === 'success') {
        navigate({ to: '/payment/success' });
      }
    }, 900);
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-light-surface text-light-on-surface font-body antialiased selection:bg-pastel-yellow selection:text-light-on-surface">
      <CheckoutOutcomeHeader secondaryLinkLabel="Billing Settings" />

      <main className="flex-1 px-4 sm:px-6 lg:px-10 py-8 sm:py-10 lg:py-14 flex items-center justify-center">
        <div className="w-full max-w-[680px] flex flex-col gap-6">
          {/* Failure Hero */}
          <section
            aria-label="Payment failed status"
            className="flex flex-col items-center text-center gap-3"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-pastel-pink border border-light-outline-variant px-4 py-1.5">
              <AlertCircle className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
              <span className="font-body text-label-md text-light-on-surface">
                Payment Declined
              </span>
            </div>

            <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-light-on-surface text-balance">
              We couldn’t process your payment
            </h1>

            <p className="max-w-prose font-body text-body-md text-light-on-surface-variant text-pretty">
              No charge was made to your card, and your existing{' '}
              <span className="font-medium text-light-on-surface">{outcome.previousPlanName}</span>{' '}
              remains active. Review the reason below and retry or switch cards to activate{' '}
              <span className="font-medium text-light-on-surface">{outcome.planName}</span>.
            </p>
          </section>

          {/* Failure Reason & Attempted Order Card */}
          <section
            aria-label="Payment decline details"
            className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-7 shadow-sm flex flex-col gap-6"
          >
            {/* Decline Reason Callout */}
            <div className="rounded-lg bg-pastel-pink/40 border border-light-outline-variant p-4 sm:p-5 flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-md bg-light-surface-card border border-light-outline-variant flex items-center justify-center text-accent shrink-0">
                <CreditCard className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-body text-label-lg text-light-on-surface">
                  {outcome.declineTitle ?? 'Card declined by issuing bank (do_not_honor)'}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                  {outcome.declineDetail ??
                    'Your bank may require 3D Secure verification, have insufficient funds, or block recurring international SaaS charges.'}
                </p>
              </div>
            </div>

            {/* Attempted Order Details Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-light-outline-variant">
              <div className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-outline">Attempted plan</span>
                <span className="font-body text-label-md text-light-on-surface">
                  {attemptedPlanLabel}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-outline">Amount due</span>
                <span className="font-body text-label-md text-light-on-surface tabular-nums">
                  {outcome.amountFormatted}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-outline">Card attempted</span>
                <span className="font-body text-label-md text-light-on-surface tabular-nums">
                  {outcome.cardBrand} •••• {subscription.cardLast4 || outcome.cardLast4}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-outline">Attempted at</span>
                <span className="font-body text-label-md text-light-on-surface tabular-nums">
                  {outcome.paidOrAttemptedAt}
                </span>
              </div>
            </div>

            {/* Quick Recovery Steps */}
            <div className="flex flex-col gap-2.5">
              <span className="font-body text-label-md text-light-on-surface">
                How to fix this in 30 seconds
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-lg bg-light-surface border border-light-outline-variant p-3.5 flex items-start gap-2.5">
                  <ShieldCheck
                    className="w-4 h-4 text-light-on-surface shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Approve the bank SMS / app notification and click retry.
                  </span>
                </div>
                <div className="rounded-lg bg-light-surface border border-light-outline-variant p-3.5 flex items-start gap-2.5">
                  <CreditCard
                    className="w-4 h-4 text-light-on-surface shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Or switch to another Visa, Mastercard, or Apple Pay card.
                  </span>
                </div>
              </div>
            </div>

            {/* Primary & Secondary Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                id="retry-payment-btn"
                type="button"
                disabled={retrying}
                onClick={handleRetryPayment}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-6 py-3.5 font-body text-label-lg transition-transform duration-state-change hover:-translate-y-0.5 disabled:opacity-75 disabled:hover:translate-y-0"
              >
                <RefreshCw
                  className={`w-[18px] h-[18px] shrink-0 ${retrying ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{retrying ? 'Retrying Payment…' : 'Try Payment Again'}</span>
              </button>

              <Link
                to="/manage-plan"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-pastel-yellow border border-light-primary px-5 py-3.5 font-body text-label-lg text-light-on-surface hover:bg-pastel-yellow-deep transition-colors whitespace-nowrap"
              >
                <CreditCard className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span>Update Card</span>
              </Link>
            </div>
          </section>

          {/* Support & Escape Footer */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 font-body text-body-sm text-light-on-surface-variant">
            <Link
              to="/pricing"
              className="inline-flex items-center gap-1.5 text-light-on-surface hover:text-accent transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Choose a different plan</span>
            </Link>
            <span aria-hidden="true">·</span>
            <Link
              to="/manage-plan"
              className="inline-flex items-center gap-1.5 text-light-on-surface hover:text-accent transition-colors"
            >
              <Headphones className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Contact billing support</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

import { CreditCard } from 'lucide-react';
import type { SubscriptionState } from '../../../types';

interface PaymentBillingColumnProps {
  subscription: SubscriptionState;
  onOpenCardModal: () => void;
  onOpenBillingModal: () => void;
}

export function PaymentBillingColumn({
  subscription,
  onOpenCardModal,
  onOpenBillingModal,
}: PaymentBillingColumnProps) {
  return (
    <div className="lg:col-span-5 flex flex-col gap-6">
      {/* Payment Method */}
      <section className="rounded-xl bg-light-surface-card border border-light-outline-variant p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-headline-sm text-light-on-surface">Payment Method</h2>
          <span className="rounded-full bg-light-surface-container px-2.5 py-0.5 font-body text-label-sm text-light-on-surface-variant">
            Default
          </span>
        </div>

        <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-11 h-8 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center font-body text-label-sm">
              {subscription.cardBrand}
            </span>
            <div>
              <span className="block font-body text-label-md text-light-on-surface tabular-nums">
                {subscription.cardBrand} ending in {subscription.cardLast4}
              </span>
              <span className="block font-body text-label-sm text-light-on-surface-variant tabular-nums">
                Expires {subscription.cardExpiry}
              </span>
            </div>
          </div>
          <CreditCard className="w-4 h-4 text-light-on-surface-variant" aria-hidden="true" />
        </div>

        <button
          type="button"
          onClick={onOpenCardModal}
          className="rounded-full bg-light-surface-container border border-light-outline-variant py-2.5 font-body text-label-md text-light-on-surface hover:bg-pastel-yellow/50 transition-colors"
        >
          Update card
        </button>
      </section>

      {/* Billing Details */}
      <section className="rounded-xl bg-light-surface-card border border-light-outline-variant p-6 flex flex-col gap-4">
        <h2 className="font-headline text-headline-sm text-light-on-surface">Billing Details</h2>
        <div className="flex flex-col gap-3 font-body text-body-sm">
          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-1.5 border-b border-light-outline-variant">
            <span className="text-light-on-surface-variant">Billing email</span>
            <span className="text-light-on-surface break-all">{subscription.billingEmail}</span>
          </div>
          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-1.5 border-b border-light-outline-variant">
            <span className="text-light-on-surface-variant">Company</span>
            <span className="text-light-on-surface">{subscription.companyName}</span>
          </div>
          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-1.5">
            <span className="text-light-on-surface-variant">VAT / Tax ID</span>
            <span className="text-light-on-surface tabular-nums">{subscription.taxId}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenBillingModal}
          className="rounded-full bg-light-surface-container border border-light-outline-variant py-2.5 font-body text-label-md text-light-on-surface hover:bg-light-surface transition-colors"
        >
          Edit billing details
        </button>
      </section>
    </div>
  );
}

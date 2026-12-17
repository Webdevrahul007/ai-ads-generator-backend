import React, { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import { InvoiceHistoryCard } from './ManagePlan/sections/InvoiceHistoryCard';
import { ManagePlanModals } from './ManagePlan/sections/ManagePlanModals';
import { PaymentBillingColumn } from './ManagePlan/sections/PaymentBillingColumn';

export function ManagePlanPage() {
  const {
    subscription,
    buyExtraCredits,
    toggleAutoRenew,
    updatePaymentMethod,
    updateBillingDetails,
    showToast,
  } = useAdCrexStore();

  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [cardLast4, setCardLast4] = useState(subscription.cardLast4);
  const [cardExpiry, setCardExpiry] = useState(subscription.cardExpiry);

  const [billingModalOpen, setBillingModalOpen] = useState(false);
  const [billingEmail, setBillingEmail] = useState(subscription.billingEmail);
  const [companyName, setCompanyName] = useState(subscription.companyName);
  const [taxId, setTaxId] = useState(subscription.taxId);

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    updatePaymentMethod(cardLast4.replace(/\D/g, '').slice(-4) || '4242', cardExpiry);
    setCardModalOpen(false);
  };

  const handleSaveBilling = (e: React.FormEvent) => {
    e.preventDefault();
    updateBillingDetails({
      billingEmail: billingEmail.trim() || subscription.billingEmail,
      companyName: companyName.trim() || subscription.companyName,
      taxId: taxId.trim() || subscription.taxId,
    });
    setBillingModalOpen(false);
  };

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1200px] w-full mx-auto flex flex-col gap-6">
      {/* Header & Back Link */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <Link
            to="/pricing"
            className="inline-flex items-center gap-1.5 font-body text-label-md text-light-on-surface-variant hover:text-light-on-surface transition-colors self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Pricing &amp; Plans</span>
          </Link>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            Manage Plan
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Update your subscription, payment method, billing details, and download invoices.
          </p>
        </div>
      </section>

      {/* Active Subscription Card */}
      <section className="rounded-xl bg-light-surface-card border border-light-outline-variant p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-full bg-pastel-mint px-3 py-1 font-body text-label-sm text-success">
              Active Subscription
            </span>
            <span className="rounded-full bg-pastel-yellow px-3 py-1 font-body text-label-sm text-light-on-surface">
              {subscription.autoRenew ? 'Auto-renew ON' : 'Cancels at period end'}
            </span>
          </div>
          <div className="flex items-baseline gap-2.5 mt-1">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {subscription.planName}
            </h2>
            <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
              ${subscription.monthlyPrice} / month
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {subscription.creditsTotal.toLocaleString()} monthly credits · 5 Brand Kits · Next
            billing date: {subscription.nextBillingDate}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/pricing"
            className="rounded-full bg-light-primary text-light-on-primary px-5 py-2.5 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5"
          >
            Switch Plan
          </Link>
          <button
            type="button"
            onClick={() => buyExtraCredits(500, '$19.00')}
            className="rounded-full bg-pastel-yellow border border-light-primary px-5 py-2.5 font-body text-label-md text-light-on-surface transition-transform duration-state-change hover:-translate-y-0.5"
          >
            Buy Extra Credits
          </button>
          <button
            type="button"
            onClick={toggleAutoRenew}
            className="rounded-full bg-light-surface-container border border-light-outline-variant px-4 py-2.5 font-body text-label-md text-light-on-surface-variant hover:text-light-on-surface transition-colors"
          >
            {subscription.autoRenew ? 'Cancel Subscription' : 'Resume Subscription'}
          </button>
        </div>
      </section>

      {/* Two-Column Billing Details & Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <PaymentBillingColumn
          subscription={subscription}
          onOpenCardModal={() => {
            setCardLast4(subscription.cardLast4);
            setCardExpiry(subscription.cardExpiry);
            setCardModalOpen(true);
          }}
          onOpenBillingModal={() => {
            setBillingEmail(subscription.billingEmail);
            setCompanyName(subscription.companyName);
            setTaxId(subscription.taxId);
            setBillingModalOpen(true);
          }}
        />

        <InvoiceHistoryCard
          invoices={subscription.invoices}
          onDownloadReceipt={(date) => showToast(`Downloaded PDF receipt for ${date}`)}
        />
      </div>

      <ManagePlanModals
        cardModalOpen={cardModalOpen}
        onCloseCardModal={() => setCardModalOpen(false)}
        cardLast4={cardLast4}
        onCardLast4Change={setCardLast4}
        cardExpiry={cardExpiry}
        onCardExpiryChange={setCardExpiry}
        onSaveCard={handleSaveCard}
        billingModalOpen={billingModalOpen}
        onCloseBillingModal={() => setBillingModalOpen(false)}
        billingEmail={billingEmail}
        onBillingEmailChange={setBillingEmail}
        companyName={companyName}
        onCompanyNameChange={setCompanyName}
        taxId={taxId}
        onTaxIdChange={setTaxId}
        onSaveBilling={handleSaveBilling}
      />
    </main>
  );
}

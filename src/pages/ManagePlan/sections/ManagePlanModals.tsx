import React from 'react';
import { ModalShell } from '../../../components/common';

interface ManagePlanModalsProps {
  cardModalOpen: boolean;
  onCloseCardModal: () => void;
  cardLast4: string;
  onCardLast4Change: (value: string) => void;
  cardExpiry: string;
  onCardExpiryChange: (value: string) => void;
  onSaveCard: (e: React.FormEvent) => void;
  billingModalOpen: boolean;
  onCloseBillingModal: () => void;
  billingEmail: string;
  onBillingEmailChange: (value: string) => void;
  companyName: string;
  onCompanyNameChange: (value: string) => void;
  taxId: string;
  onTaxIdChange: (value: string) => void;
  onSaveBilling: (e: React.FormEvent) => void;
}

export function ManagePlanModals({
  cardModalOpen,
  onCloseCardModal,
  cardLast4,
  onCardLast4Change,
  cardExpiry,
  onCardExpiryChange,
  onSaveCard,
  billingModalOpen,
  onCloseBillingModal,
  billingEmail,
  onBillingEmailChange,
  companyName,
  onCompanyNameChange,
  taxId,
  onTaxIdChange,
  onSaveBilling,
}: ManagePlanModalsProps) {
  return (
    <>
      {/* Update Card Modal */}
      <ModalShell
        open={cardModalOpen}
        onClose={onCloseCardModal}
        title="Update Payment Card"
        subtitle="Update your default billing card for monthly renewals and credit top-ups."
      >
        <form onSubmit={onSaveCard} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="card-last4"
              className="font-body text-label-sm text-light-on-surface-variant"
            >
              Card Last 4 Digits
            </label>
            <input
              id="card-last4"
              type="text"
              maxLength={4}
              value={cardLast4}
              onChange={(e) => onCardLast4Change(e.target.value)}
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="card-exp"
              className="font-body text-label-sm text-light-on-surface-variant"
            >
              Expiration (MM/YYYY)
            </label>
            <input
              id="card-exp"
              type="text"
              value={cardExpiry}
              onChange={(e) => onCardExpiryChange(e.target.value)}
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onCloseCardModal}
              className="rounded-full bg-light-surface-container px-4 py-2 font-body text-label-md text-light-on-surface-variant"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md"
            >
              Save Card
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Edit Billing Details Modal */}
      <ModalShell
        open={billingModalOpen}
        onClose={onCloseBillingModal}
        title="Edit Billing Details"
        subtitle="These details appear on all monthly and top-up PDF invoices."
      >
        <form onSubmit={onSaveBilling} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="bill-email"
              className="font-body text-label-sm text-light-on-surface-variant"
            >
              Billing Email
            </label>
            <input
              id="bill-email"
              type="email"
              value={billingEmail}
              onChange={(e) => onBillingEmailChange(e.target.value)}
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="bill-company"
              className="font-body text-label-sm text-light-on-surface-variant"
            >
              Company Name
            </label>
            <input
              id="bill-company"
              type="text"
              value={companyName}
              onChange={(e) => onCompanyNameChange(e.target.value)}
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="bill-tax"
              className="font-body text-label-sm text-light-on-surface-variant"
            >
              VAT / Tax ID
            </label>
            <input
              id="bill-tax"
              type="text"
              value={taxId}
              onChange={(e) => onTaxIdChange(e.target.value)}
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onCloseBillingModal}
              className="rounded-full bg-light-surface-container px-4 py-2 font-body text-label-md text-light-on-surface-variant"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md"
            >
              Save Billing Info
            </button>
          </div>
        </form>
      </ModalShell>
    </>
  );
}

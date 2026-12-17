import { Link } from '@tanstack/react-router';
import { ModalShell } from '../../../components/common';
import type { SubscriptionState } from '../../../types';

interface ProfileSecurityAndCreditsProps {
  subscription: SubscriptionState;
  creditPercent: number;
  passwordModalOpen: boolean;
  newPassword: string;
  onOpenPasswordModal: () => void;
  onClosePasswordModal: () => void;
  onNewPasswordChange: (value: string) => void;
  onUpdatePassword: () => void;
  onSignOutAllDevices: () => void;
}

export function ProfileCreditsCard({
  subscription,
  creditPercent,
}: {
  subscription: SubscriptionState;
  creditPercent: number;
}) {
  return (
    <section className="rounded-xl bg-light-surface-card border border-light-outline-variant p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-headline-sm text-light-on-surface">
          Credits &amp; Usage
        </h2>
        <span className="rounded-full bg-pastel-yellow px-2.5 py-0.5 font-body text-label-sm text-light-on-surface dark:text-[#FBBF24] tabular-nums">
          {subscription.creditsRemaining.toLocaleString()} left
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex justify-between font-body text-label-sm text-light-on-surface-variant">
          <span className="tabular-nums">
            {subscription.creditsRemaining.toLocaleString()} /{' '}
            {subscription.creditsTotal.toLocaleString()} monthly credits
          </span>
          <span className="tabular-nums">{creditPercent}%</span>
        </div>
        <div className="h-2.5 rounded-full bg-light-surface-container overflow-hidden">
          <div
            className="h-full rounded-full bg-light-primary transition-[width] duration-300"
            style={{ width: `${creditPercent}%` }}
          />
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="font-body text-label-sm text-light-on-surface-variant">
          Renews {subscription.nextBillingDate}
        </span>
        <Link
          to="/manage-plan"
          className="rounded-full bg-light-surface-container border border-light-outline-variant px-3.5 py-1.5 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow/60 transition-colors"
        >
          Manage Plan
        </Link>
      </div>
    </section>
  );
}

export function ProfileSecurityCard({
  passwordModalOpen,
  newPassword,
  onOpenPasswordModal,
  onClosePasswordModal,
  onNewPasswordChange,
  onUpdatePassword,
  onSignOutAllDevices,
}: Omit<ProfileSecurityAndCreditsProps, 'subscription' | 'creditPercent'>) {
  return (
    <>
      <section className="rounded-xl bg-light-surface-card border border-light-outline-variant p-6 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-headline-sm text-light-on-surface">Security</h2>
          <span className="rounded-full bg-pastel-mint px-2.5 py-0.5 font-body text-label-sm text-success">
            2FA Enabled
          </span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Protect your AdCrex workspace with passkeys or two-factor authentication.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={onOpenPasswordModal}
            className="rounded-full bg-light-surface-container border border-light-outline-variant px-4 py-2 font-body text-label-sm text-light-on-surface hover:bg-light-surface transition-colors"
          >
            Change password
          </button>
          <button
            type="button"
            onClick={onSignOutAllDevices}
            className="rounded-full bg-light-surface-container border border-light-outline-variant px-4 py-2 font-body text-label-sm text-light-on-surface-variant hover:text-light-on-surface transition-colors"
          >
            Sign out all devices
          </button>
          <Link
            to="/login"
            className="rounded-full bg-light-surface-container border border-light-outline-variant px-4 py-2 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow/60 transition-colors"
          >
            Sign out
          </Link>
        </div>
      </section>

      <ModalShell
        open={passwordModalOpen}
        onClose={onClosePasswordModal}
        title="Change Password"
        subtitle="Use at least 12 characters for your AdCrex studio account."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUpdatePassword();
          }}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="new-pwd"
              className="font-body text-label-sm text-light-on-surface-variant"
            >
              New Password
            </label>
            <input
              id="new-pwd"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => onNewPasswordChange(e.target.value)}
              placeholder="Enter new password"
              className="rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClosePasswordModal}
              className="rounded-full bg-light-surface-container px-4 py-2 font-body text-label-md text-light-on-surface-variant"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md"
            >
              Update Password
            </button>
          </div>
        </form>
      </ModalShell>
    </>
  );
}

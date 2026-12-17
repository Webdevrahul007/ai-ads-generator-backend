import React from 'react';
import { ModalShell } from '../../../components/common';

interface ForgotPasswordModalProps {
  open: boolean;
  onClose: () => void;
  resetEmail: string;
  onResetEmailChange: (email: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function ForgotPasswordModal({
  open,
  onClose,
  resetEmail,
  onResetEmailChange,
  onSubmit,
}: ForgotPasswordModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Reset your password"
      subtitle="Enter your work email and we'll send a secure AdCrex sign-in reset link."
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="reset-email-input"
            className="font-body text-label-sm text-light-on-surface-variant"
          >
            Work Email
          </label>
          <input
            id="reset-email-input"
            type="email"
            required
            value={resetEmail}
            onChange={(e) => onResetEmailChange(e.target.value)}
            placeholder="hanna@velonord.com"
            className="w-full rounded-lg bg-light-surface border border-light-outline-variant px-4 py-2.5 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          />
        </div>
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-light-surface-container px-4 py-2 font-body text-label-md text-light-on-surface-variant"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md"
          >
            Send Reset Link
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

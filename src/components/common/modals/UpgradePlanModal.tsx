import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { CreditCard, X, Zap } from 'lucide-react';
import { useAdCrexStore } from '../../../hooks/useAdCrexStore';
import type { UpgradeBillingCycle, UpgradePlanId } from '../../../types';
import {
  getDefaultSelectedUpgradePlan,
  getUpgradeConfirmLabel,
  getUpgradeDueSummary,
  getUpgradePlanById,
  getUpgradePlanCardPillLabel,
  getUpgradePlanPrice,
  UPGRADE_DIALOG_PLANS,
} from '../../../utils';
import { UpgradePlanCard } from './UpgradePlanCard';

export function UpgradePlanModal() {
  const navigate = useNavigate();
  const {
    upgradeModalOpen,
    setUpgradeModalOpen,
    subscription,
    setBillingCycle: setStoreBillingCycle,
    purchasePlan,
    showToast,
    startGlobalLoading,
    stopGlobalLoading,
  } = useAdCrexStore();

  const [billingCycle, setBillingCycle] = useState<UpgradeBillingCycle>(subscription.billingCycle);
  const [selectedPlan, setSelectedPlan] = useState<UpgradePlanId>(() =>
    getDefaultSelectedUpgradePlan(subscription.planId),
  );
  const [confirmed, setConfirmed] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const wasOpenRef = useRef(false);

  const clearPendingClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (upgradeModalOpen && !wasOpenRef.current) {
      clearPendingClose();
      setBillingCycle(subscription.billingCycle);
      setSelectedPlan(getDefaultSelectedUpgradePlan(subscription.planId));
      setConfirmed(false);
    } else if (!upgradeModalOpen && wasOpenRef.current) {
      clearPendingClose();
      setConfirmed(false);
    }
    wasOpenRef.current = upgradeModalOpen;
  }, [upgradeModalOpen, subscription.billingCycle, subscription.planId]);

  useEffect(() => {
    return () => {
      clearPendingClose();
      stopGlobalLoading('plan-checkout');
    };
  }, [stopGlobalLoading]);

  useEffect(() => {
    if (!upgradeModalOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        clearPendingClose();
        setUpgradeModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [upgradeModalOpen, setUpgradeModalOpen]);

  const currentPlan = getUpgradePlanById(subscription.planId);
  const dueSummary = getUpgradeDueSummary(
    selectedPlan,
    subscription.planId,
    billingCycle,
    subscription.nextBillingDate,
  );
  const confirmLabel = getUpgradeConfirmLabel(selectedPlan, subscription.planId, confirmed);

  const handleClose = () => {
    clearPendingClose();
    setUpgradeModalOpen(false);
  };

  const handleConfirm = () => {
    if (confirmed) return;
    setStoreBillingCycle(billingCycle);
    if (selectedPlan !== subscription.planId) {
      const outcome = purchasePlan(selectedPlan, billingCycle);
      clearPendingClose();
      if (outcome === 'failed') {
        setUpgradeModalOpen(false);
        navigate({ to: '/payment/failed' });
        return;
      }
      setConfirmed(true);
      startGlobalLoading({
        id: 'plan-checkout',
        mode: 'bar',
        label: 'Completing plan checkout…',
      });
      closeTimerRef.current = window.setTimeout(() => {
        setConfirmed(false);
        stopGlobalLoading('plan-checkout');
        setUpgradeModalOpen(false);
        navigate({ to: '/payment/success' });
      }, 450);
      return;
    }

    const cycleLabel = billingCycle === 'annual' ? 'Annual' : 'Monthly';
    showToast(`Keeping ${currentPlan.name} Plan (${cycleLabel} billing)`);
    setConfirmed(true);
    clearPendingClose();
    closeTimerRef.current = window.setTimeout(() => {
      setConfirmed(false);
      setUpgradeModalOpen(false);
    }, 900);
  };

  return (
    <AnimatePresence>
      {upgradeModalOpen && (
        <div
          id="upgrade-plan-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upgrade-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={handleClose}
            className="fixed inset-0 bg-light-primary/45 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            className="relative z-10 w-full max-w-[960px] rounded-xl bg-light-surface-card border border-light-outline-variant shadow-lg overflow-hidden flex flex-col max-h-[92vh]"
          >
            <header className="px-5 sm:px-6 py-5 border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
              <div>
                <h2
                  id="upgrade-dialog-title"
                  className="font-headline text-headline-sm md:text-headline-md text-light-on-surface text-balance"
                >
                  Upgrade Your Plan
                </h2>
                <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant text-pretty">
                  Unlock more monthly credits, team seats, and priority 4K rendering.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
                <div
                  role="group"
                  aria-label="Billing cycle"
                  className="inline-flex flex-wrap items-center gap-1 rounded-full bg-light-surface border border-light-outline-variant p-1"
                >
                  <button
                    type="button"
                    aria-pressed={billingCycle === 'monthly'}
                    onClick={() => setBillingCycle('monthly')}
                    className={`rounded-full px-3.5 py-1.5 font-body text-label-sm transition-colors ${
                      billingCycle === 'monthly'
                        ? 'bg-light-primary text-light-on-primary'
                        : 'text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    aria-pressed={billingCycle === 'annual'}
                    onClick={() => setBillingCycle('annual')}
                    className={`rounded-full px-3.5 py-1.5 font-body text-label-sm transition-colors ${
                      billingCycle === 'annual'
                        ? 'bg-light-primary text-light-on-primary'
                        : 'text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    Annual · Save 20%
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close upgrade dialog"
                  className="w-9 h-9 rounded-full bg-light-surface-container flex items-center justify-center text-light-on-surface hover:bg-pastel-yellow dark:hover:text-[#131314] transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            <div className="px-5 sm:px-6 py-3.5 bg-light-surface border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full bg-pastel-mint px-2.5 py-0.5 font-body text-label-sm text-success">
                  Current Plan
                </span>
                <span className="font-headline text-label-lg text-light-on-surface">
                  {currentPlan.name}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  {subscription.creditsRemaining.toLocaleString()} of{' '}
                  {subscription.creditsTotal.toLocaleString()} credits remaining · Renews{' '}
                  {subscription.nextBillingDate}
                </span>
              </div>
              <span className="font-body text-label-sm text-light-on-surface-variant">
                Instant prorated credit applied today
              </span>
            </div>

            <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch overflow-y-auto">
              {UPGRADE_DIALOG_PLANS.map((plan) => (
                <UpgradePlanCard
                  key={plan.id}
                  plan={plan}
                  price={getUpgradePlanPrice(plan.id, billingCycle)}
                  pillLabel={getUpgradePlanCardPillLabel(
                    plan.id,
                    selectedPlan,
                    subscription.planId,
                  )}
                  isSelected={selectedPlan === plan.id}
                  isCurrent={subscription.planId === plan.id}
                  onSelect={() => setSelectedPlan(plan.id)}
                />
              ))}
            </div>

            <footer className="px-5 sm:px-6 py-4 bg-light-surface border-t border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CreditCard
                    className="w-4 h-4 text-light-on-surface-variant shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-body text-label-md text-light-on-surface tabular-nums">
                    {subscription.cardBrand} ending in {subscription.cardLast4}
                  </span>
                  <span className="text-light-outline">·</span>
                  <Link
                    to="/manage-plan"
                    onClick={handleClose}
                    className="font-body text-label-sm text-light-on-surface underline hover:text-light-on-surface-variant"
                  >
                    Change payment method
                  </Link>
                </div>
                <p
                  id="upgrade-due-summary"
                  className="font-body text-body-sm text-light-on-surface-variant tabular-nums"
                >
                  {dueSummary}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={handleClose}
                  className="rounded-full bg-light-surface-card border border-light-outline-variant px-5 py-2.5 font-body text-label-md text-light-on-surface hover:bg-light-surface-container transition-colors"
                >
                  Cancel
                </button>
                <button
                  id="confirm-upgrade-btn"
                  type="button"
                  onClick={handleConfirm}
                  className="inline-flex items-center gap-2 rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5"
                >
                  <span id="confirm-upgrade-label">{confirmLabel}</span>
                  <Zap className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

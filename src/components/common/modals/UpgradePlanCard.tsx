import { Check } from 'lucide-react';
import type { UpgradeDialogPlan } from '../../../types';

interface UpgradePlanCardProps {
  plan: UpgradeDialogPlan;
  price: number;
  pillLabel: string;
  isSelected: boolean;
  isCurrent: boolean;
  onSelect: () => void;
}

export function UpgradePlanCard({
  plan,
  price,
  pillLabel,
  isSelected,
  isCurrent,
  onSelect,
}: UpgradePlanCardProps) {
  return (
    <button
      type="button"
      data-plan={plan.name}
      aria-pressed={isSelected}
      onClick={onSelect}
      className={`text-left rounded-xl p-5 flex flex-col justify-between gap-5 cursor-pointer transition-colors ${
        isSelected
          ? 'bg-pastel-yellow/35 dark:bg-pastel-yellow/15 border-2 border-light-primary'
          : 'bg-light-surface border border-light-outline-variant hover:border-light-primary'
      }`}
    >
      <div className="flex flex-col gap-3.5 w-full">
        <div className="flex items-center justify-between gap-2">
          <span className="font-headline text-headline-sm text-light-on-surface">
            {plan.name}
          </span>
          {isCurrent ? (
            <span className="rounded-full bg-light-surface-card border border-light-outline-variant px-2.5 py-0.5 font-body text-label-sm text-light-on-surface-variant shrink-0">
              Active
            </span>
          ) : plan.badgeTone === 'mint' ? (
            <span className="rounded-full bg-pastel-mint px-2.5 py-0.5 font-body text-label-sm text-success shrink-0">
              {plan.badgeText}
            </span>
          ) : plan.badgeTone === 'blue' ? (
            <span className="rounded-full bg-pastel-blue px-2.5 py-0.5 font-body text-label-sm text-light-on-surface dark:text-[#131314] tabular-nums shrink-0">
              {plan.badgeText}
            </span>
          ) : (
            <span className="rounded-full bg-light-surface-card border border-light-outline-variant px-2.5 py-0.5 font-body text-label-sm text-light-on-surface-variant tabular-nums shrink-0">
              {plan.badgeText}
            </span>
          )}
        </div>

        <div className="flex items-baseline gap-1.5">
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            ${price}
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            / month
          </span>
        </div>

        <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
          {plan.description}
        </p>

        <div
          className={`flex flex-col gap-2 pt-3 border-t border-light-outline-variant font-body text-body-sm ${
            plan.emphasizeFeatures
              ? 'text-light-on-surface'
              : 'text-light-on-surface-variant'
          }`}
        >
          {plan.features.map((feat) => (
            <div key={feat} className="flex items-center gap-2">
              <Check className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
              <span>{feat}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-1 w-full">
        <span
          className={`inline-flex w-full items-center justify-center rounded-full px-4 py-2.5 font-body text-label-md transition-colors ${
            isSelected
              ? 'bg-pastel-yellow border border-light-primary text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314]'
              : isCurrent
                ? 'bg-light-surface-container text-light-on-surface-variant'
                : 'bg-light-surface-container text-light-on-surface'
          }`}
        >
          {pillLabel}
        </span>
      </div>
    </button>
  );
}

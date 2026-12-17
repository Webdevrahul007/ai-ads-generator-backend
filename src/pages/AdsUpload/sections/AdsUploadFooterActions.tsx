import { ArrowRight, Check, Rocket } from 'lucide-react';
import type { AdsUploadStep, PublishedAdCampaign } from '../../../utils';

interface AdsUploadFooterActionsProps {
  currentStep: AdsUploadStep;
  justPublished: boolean;
  lastPublished: PublishedAdCampaign | null;
  onPrevious: () => void;
  onPrimaryAction: () => void;
}

export function AdsUploadFooterActions({
  currentStep,
  justPublished,
  lastPublished,
  onPrevious,
  onPrimaryAction,
}: AdsUploadFooterActionsProps) {
  const isFinalStep = currentStep === 3;

  return (
    <div className="flex flex-col gap-3">
      {lastPublished && isFinalStep && (
        <div
          id="published-campaign-status"
          role="status"
          className="rounded-[14px] bg-pastel-mint/60 border border-success/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Check className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
            <span className="font-body text-label-sm text-success truncate">
              Published “{lastPublished.adName}” to {lastPublished.accountLabel}
            </span>
          </div>
          <span className="font-body text-label-sm text-success/80 tabular-nums shrink-0">
            {lastPublished.dailyBudget}
          </span>
        </div>
      )}

      <div className="pt-4 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <button
          id="prev-step-btn"
          type="button"
          disabled={currentStep === 1}
          onClick={onPrevious}
          className="rounded-full bg-light-surface-card border border-light-outline-variant px-4 sm:px-5 py-2.5 font-body text-label-md text-light-on-surface hover:bg-light-surface-container transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
        >
          Previous
        </button>

        <button
          id="publish-ad-btn"
          type="button"
          onClick={onPrimaryAction}
          className="inline-flex items-center gap-2 rounded-full bg-light-primary text-light-on-primary px-4 sm:px-6 py-2.5 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5 whitespace-nowrap shrink-0"
        >
          <span id="publish-ad-label">
            {isFinalStep
              ? justPublished
                ? 'Ad Uploaded & Published'
                : 'Upload & Publish Ad'
              : 'Next Step'}
          </span>
          {isFinalStep ? (
            justPublished ? (
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Rocket className="w-4 h-4 shrink-0" aria-hidden="true" />
            )
          ) : (
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}

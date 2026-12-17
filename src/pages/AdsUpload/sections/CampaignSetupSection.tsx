import { ChevronDown } from 'lucide-react';
import {
  BID_STRATEGIES,
  CAMPAIGN_OBJECTIVES,
  type AdsUploadDraft,
  type AdsUploadValidationErrors,
  type BidStrategy,
  type CampaignObjective,
} from '../../../utils';

interface CampaignSetupSectionProps {
  draft: AdsUploadDraft;
  errors: AdsUploadValidationErrors;
  onUpdate: (patch: Partial<AdsUploadDraft>) => void;
}

export function CampaignSetupSection({
  draft,
  errors,
  onUpdate,
}: CampaignSetupSectionProps) {
  return (
    <section id="step-panel-1" className="step-panel flex flex-col gap-5">
      <div>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface text-balance">
          Campaign Setup
        </h1>
        <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">
          Choose your campaign objective, budget, and connected ad account.
        </p>
      </div>

      <div className="rounded-[20px] bg-light-surface-card border border-light-outline-variant p-5 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-light-on-surface">
            Campaign Name <span className="text-light-on-surface-variant">*</span>
          </span>
          <input
            id="input-campaign-name"
            type="text"
            value={draft.campaignName}
            onChange={(e) => onUpdate({ campaignName: e.target.value })}
            aria-invalid={Boolean(errors.campaignName)}
            className={`rounded-[12px] border bg-light-surface px-3.5 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none ${
              errors.campaignName ? 'border-accent' : 'border-light-outline-variant'
            }`}
          />
          {errors.campaignName && (
            <span className="font-body text-label-sm text-accent">
              {errors.campaignName}
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-light-on-surface">
            Campaign Objective <span className="text-light-on-surface-variant">*</span>
          </span>
          <div className="relative">
            <select
              id="input-campaign-objective"
              value={draft.campaignObjective}
              onChange={(e) =>
                onUpdate({ campaignObjective: e.target.value as CampaignObjective })
              }
              className="w-full appearance-none rounded-[12px] border border-light-outline-variant bg-light-surface pl-3.5 pr-10 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              {CAMPAIGN_OBJECTIVES.map((objective) => (
                <option key={objective} value={objective}>
                  {objective}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-light-on-surface-variant"
              aria-hidden="true"
            />
          </div>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-light-on-surface">
              Daily Budget
            </span>
            <input
              id="input-daily-budget"
              type="text"
              value={draft.dailyBudget}
              onChange={(e) => onUpdate({ dailyBudget: e.target.value })}
              className="rounded-[12px] border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-light-on-surface">
              Bid Strategy
            </span>
            <div className="relative">
              <select
                id="input-bid-strategy"
                value={draft.bidStrategy}
                onChange={(e) =>
                  onUpdate({ bidStrategy: e.target.value as BidStrategy })
                }
                className="w-full appearance-none rounded-[12px] border border-light-outline-variant bg-light-surface pl-3.5 pr-10 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                {BID_STRATEGIES.map((strategy) => (
                  <option key={strategy} value={strategy}>
                    {strategy}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-light-on-surface-variant"
                aria-hidden="true"
              />
            </div>
          </label>
        </div>
      </div>
    </section>
  );
}

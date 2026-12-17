import { ChevronDown } from 'lucide-react';
import {
  AD_CTA_OPTIONS,
  type AdCallToAction,
  type AdsUploadDraft,
  type AdsUploadPageOption,
  type AdsUploadValidationErrors,
} from '../../../utils';

interface AdCreativeSectionProps {
  draft: AdsUploadDraft;
  errors: AdsUploadValidationErrors;
  pageOptions: readonly AdsUploadPageOption[];
  onUpdate: (patch: Partial<AdsUploadDraft>) => void;
}

export function AdCreativeSection({
  draft,
  errors,
  pageOptions,
  onUpdate,
}: AdCreativeSectionProps) {
  return (
    <section id="step-panel-3" className="step-panel flex flex-col gap-5">
      <div>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface text-balance">
          Ad Creative
        </h1>
        <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">
          Customize the final ad look and tracking settings.
        </p>
      </div>

      <div className="rounded-[20px] bg-light-surface-card border border-light-outline-variant p-5 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-light-on-surface">
            Ad Name <span className="text-light-on-surface-variant">*</span>
          </span>
          <input
            id="input-ad-name"
            type="text"
            value={draft.adName}
            onChange={(e) => onUpdate({ adName: e.target.value })}
            aria-invalid={Boolean(errors.adName)}
            className={`rounded-[12px] border bg-light-surface px-3.5 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none ${
              errors.adName ? 'border-accent' : 'border-light-outline-variant'
            }`}
          />
          {errors.adName && (
            <span className="font-body text-label-sm text-accent">
              {errors.adName}
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-light-on-surface">
            Primary Text <span className="text-light-on-surface-variant">*</span>
          </span>
          <textarea
            id="input-primary-text"
            rows={4}
            value={draft.primaryText}
            onChange={(e) => onUpdate({ primaryText: e.target.value })}
            aria-invalid={Boolean(errors.primaryText)}
            className={`rounded-[12px] border bg-light-surface px-3.5 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none resize-none ${
              errors.primaryText ? 'border-accent' : 'border-light-outline-variant'
            }`}
          />
          {errors.primaryText && (
            <span className="font-body text-label-sm text-accent">
              {errors.primaryText}
            </span>
          )}
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-light-on-surface">
              Page <span className="text-light-on-surface-variant">*</span>
            </span>
            <div className="relative">
              <select
                id="input-page"
                value={draft.page}
                onChange={(e) => onUpdate({ page: e.target.value })}
                className="w-full appearance-none rounded-[12px] border border-light-outline-variant bg-light-surface pl-3.5 pr-10 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                {pageOptions.map((option) => (
                  <option key={option.name} value={option.name}>
                    {option.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-light-on-surface-variant"
                aria-hidden="true"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-light-on-surface">
              Call to Action
            </span>
            <div className="relative">
              <select
                id="input-cta"
                value={draft.callToAction}
                onChange={(e) =>
                  onUpdate({ callToAction: e.target.value as AdCallToAction })
                }
                className="w-full appearance-none rounded-[12px] border border-light-outline-variant bg-light-surface pl-3.5 pr-10 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                {AD_CTA_OPTIONS.map((cta) => (
                  <option key={cta} value={cta}>
                    {cta}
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

      <div className="rounded-[20px] bg-light-surface-card border border-light-outline-variant p-5 flex flex-col gap-3">
        <div className="font-headline text-label-lg text-light-on-surface">
          Tracking &amp; Analytics
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-light-on-surface-variant">
            URL Parameters (UTM)
          </span>
          <input
            id="input-utm-params"
            type="text"
            value={draft.utmParameters}
            onChange={(e) => onUpdate({ utmParameters: e.target.value })}
            className="rounded-[12px] border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
          />
        </label>
      </div>
    </section>
  );
}

import type { AdsUploadDraft, AdsUploadValidationErrors } from '../../../utils';

interface AdSetTargetingSectionProps {
  draft: AdsUploadDraft;
  errors: AdsUploadValidationErrors;
  onUpdate: (patch: Partial<AdsUploadDraft>) => void;
}

export function AdSetTargetingSection({
  draft,
  errors,
  onUpdate,
}: AdSetTargetingSectionProps) {
  return (
    <section id="step-panel-2" className="step-panel flex flex-col gap-5">
      <div>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-md text-light-on-surface text-balance">
          Ad Set &amp; Targeting
        </h1>
        <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">
          Define who will see your ads and where.
        </p>
      </div>

      <div className="rounded-[20px] bg-light-surface-card border border-light-outline-variant p-5 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-light-on-surface">
            Ad Set Name <span className="text-light-on-surface-variant">*</span>
          </span>
          <input
            id="input-ad-set-name"
            type="text"
            value={draft.adSetName}
            onChange={(e) => onUpdate({ adSetName: e.target.value })}
            aria-invalid={Boolean(errors.adSetName)}
            className={`rounded-[12px] border bg-light-surface px-3.5 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none ${
              errors.adSetName ? 'border-accent' : 'border-light-outline-variant'
            }`}
          />
          {errors.adSetName && (
            <span className="font-body text-label-sm text-accent">
              {errors.adSetName}
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-light-on-surface">
            Destination URL <span className="text-light-on-surface-variant">*</span>
          </span>
          <input
            id="input-dest-url"
            type="url"
            value={draft.destinationUrl}
            onChange={(e) => onUpdate({ destinationUrl: e.target.value })}
            aria-invalid={Boolean(errors.destinationUrl)}
            className={`rounded-[12px] border bg-light-surface px-3.5 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none ${
              errors.destinationUrl ? 'border-accent' : 'border-light-outline-variant'
            }`}
          />
          {errors.destinationUrl && (
            <span className="font-body text-label-sm text-accent">
              {errors.destinationUrl}
            </span>
          )}
        </label>
      </div>

      <div className="rounded-[20px] bg-light-surface-card border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="font-headline text-label-lg text-light-on-surface">
          Schedule
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-light-on-surface-variant">
              Start Date
            </span>
            <input
              id="input-start-date"
              type="text"
              value={draft.startDate}
              onChange={(e) => onUpdate({ startDate: e.target.value })}
              className="rounded-[12px] border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-light-on-surface-variant">
              End Date (Optional)
            </span>
            <input
              id="input-end-date"
              type="text"
              value={draft.endDate}
              onChange={(e) => onUpdate({ endDate: e.target.value })}
              placeholder="mm/dd/yyyy, --:-- --"
              className="rounded-[12px] border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-sm text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none tabular-nums"
            />
          </label>
        </div>
      </div>

      <div className="rounded-[20px] bg-light-surface-card border border-light-outline-variant p-5 flex flex-col gap-4">
        <div className="font-headline text-label-lg text-light-on-surface">
          Audience Targeting
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-light-on-surface-variant">
            Targeted Locations
          </span>
          <input
            id="input-targeted-locations"
            type="text"
            value={draft.targetedLocations}
            onChange={(e) => onUpdate({ targetedLocations: e.target.value })}
            className="rounded-[12px] border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
          />
        </label>
      </div>
    </section>
  );
}

import { CheckCircle2 } from 'lucide-react';
import { AdCrexLogo } from '../../../components/common';
import { DASHBOARD_BRAND_SWATCHES } from '../../../utils';

interface BrandIdentitySectionProps {
  website?: string;
  brandInfo?: string;
}

export function BrandIdentitySection({
  website = 'www.adcrex.com',
  brandInfo = 'AI advertising platform for SaaS & digital marketing',
}: BrandIdentitySectionProps) {
  return (
    <article
      id="brand-identity"
      className="xl:col-span-3 rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-5 shadow-sm"
    >
      <div>
        <h1 className="font-headline text-headline-sm text-light-on-surface leading-tight">
          Brand Identity Extracted
        </h1>
        <div className="mt-2 flex items-center gap-1.5 flex-wrap">
          <span className="font-body text-label-sm text-light-on-surface-variant">
            Website:
          </span>
          <span className="font-body text-label-sm font-semibold text-light-on-surface">
            {website}
          </span>
          <CheckCircle2
            className="w-3.5 h-3.5 text-success shrink-0"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Extracted Brand Assets */}
      <div className="flex flex-col gap-2">
        <span className="font-body text-label-sm text-light-on-surface-variant">
          Extracted Brand Assets
        </span>
        <div className="rounded-2xl bg-light-surface border border-light-outline-variant px-4 py-3.5 flex items-center justify-center">
          <AdCrexLogo className="h-8 w-auto object-contain" alt="AdCrex logo" />
        </div>
      </div>

      {/* Brand Colors */}
      <div className="flex flex-col gap-2">
        <span className="font-body text-label-sm text-light-on-surface-variant">
          Brand Colors
        </span>
        <div className="grid grid-cols-4 gap-2.5">
          {DASHBOARD_BRAND_SWATCHES.map((swatch) => (
            <div
              key={swatch.id}
              className={`aspect-square w-full rounded-full ${swatch.className} border border-light-outline-variant`}
              title={swatch.title}
              aria-label={swatch.title}
            />
          ))}
        </div>
      </div>

      {/* Brand Info */}
      <div className="flex flex-col gap-1.5">
        <span className="font-body text-label-sm text-light-on-surface-variant">
          Brand Info
        </span>
        <p className="font-body text-body-sm font-medium text-light-on-surface leading-snug">
          {brandInfo}
        </p>
      </div>
    </article>
  );
}

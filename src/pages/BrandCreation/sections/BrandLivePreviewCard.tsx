import { Link } from '@tanstack/react-router';
import { Sparkles, X } from 'lucide-react';

interface BrandLivePreviewCardProps {
  displayName: string;
  displayWebsite: string;
  displayDesc: string;
  displayTagline: string;
  hasTagline: boolean;
  hasWebsite: boolean;
  logoPreview: string;
  textColor: string;
  bg1Color: string;
  bg2Color: string;
  font: string;
}

export function BrandLivePreviewCard({
  displayName,
  displayWebsite,
  displayDesc,
  displayTagline,
  hasTagline,
  hasWebsite,
  logoPreview,
  textColor,
  bg1Color,
  bg2Color,
  font,
}: BrandLivePreviewCardProps) {
  return (
    <section
      aria-label="Live brand profile preview"
      className="lg:col-span-7 bg-light-surface-container p-6 sm:p-8 lg:p-10 flex flex-col items-center justify-between gap-6 relative"
    >
      {/* Top Preview Pill & Close Button */}
      <div className="w-full flex items-center justify-between gap-3 sm:gap-4">
        <div className="hidden sm:block w-9 shrink-0" />
        <div className="inline-flex items-center gap-2 rounded-full bg-light-surface-card border border-light-outline-variant px-3.5 sm:px-4 py-1.5 shadow-sm min-w-0">
          <span className="w-2 h-2 rounded-full bg-success shrink-0" />
          <span className="font-body text-label-sm text-light-on-surface uppercase tracking-wider truncate">
            PREVIEW ONLY · Edit on left
          </span>
        </div>
        <Link
          to="/brand-kits"
          aria-label="Close brand creation"
          className="w-9 h-9 rounded-full bg-light-surface-card border border-light-outline-variant flex items-center justify-center text-light-on-surface hover:bg-pastel-yellow transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </Link>
      </div>

      {/* Brand Profile Preview Card */}
      <div className="w-full max-w-[540px] rounded-xl bg-light-surface-card border border-light-outline-variant p-6 sm:p-7 shadow-sm flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Brand Profile
            </span>
            <h2
              id="preview-brand-name"
              className="font-headline text-headline-md text-light-on-surface truncate"
            >
              {displayName}
            </h2>
            <span
              id="preview-website-sub"
              className="font-body text-body-sm text-light-on-surface-variant truncate"
            >
              {displayWebsite}
            </span>
            <span className="mt-1 inline-flex items-center gap-1.5 font-body text-label-sm text-light-on-surface-variant">
              <Sparkles className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
              <span>Auto-filled with AI — you can adjust anytime.</span>
            </span>
          </div>
          <div className="w-14 h-14 rounded-lg bg-light-surface border border-light-outline-variant p-2 flex items-center justify-center shrink-0">
            {logoPreview ? (
              <img
                src={logoPreview}
                alt="Adcrex preview logo"
                className="w-full h-full object-contain"
              />
            ) : (
              <span className="font-headline text-label-sm text-light-on-surface text-center truncate">
                {displayName.slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>
        </div>

        {/* Description Box */}
        <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            Description
          </span>
          <p
            id="preview-desc"
            className="font-body text-body-sm text-light-on-surface leading-relaxed"
          >
            {displayDesc}
          </p>
        </div>

        {/* Tagline & Website Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Tagline
            </span>
            <span
              id="preview-tagline"
              className={`font-body text-body-sm ${
                hasTagline ? 'text-light-on-surface' : 'italic text-light-on-surface-variant'
              }`}
            >
              {displayTagline}
            </span>
          </div>
          <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Website
            </span>
            <span
              id="preview-website"
              className="font-body text-body-sm text-light-on-surface break-all"
            >
              {displayWebsite}
            </span>
          </div>
        </div>

        {/* Colors Box */}
        <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Colors
            </span>
            <span className="font-body text-label-sm text-light-on-surface-variant">
              Accessible previews
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { swatchId: 'swatch-text', hexId: 'hex-text', label: 'TEXT', color: textColor },
              { swatchId: 'swatch-bg1', hexId: 'hex-bg1', label: 'PRIMARY', color: bg1Color },
              { swatchId: 'swatch-bg2', hexId: 'hex-bg2', label: 'ACCENT', color: bg2Color },
            ].map((swatch) => (
              <div key={swatch.swatchId} className="flex items-center gap-2.5">
                <span
                  id={swatch.swatchId}
                  className="w-10 h-10 rounded-md border border-light-outline-variant shrink-0"
                  style={{ backgroundColor: swatch.color }}
                />
                <div className="min-w-0">
                  <span className="block font-body text-label-sm text-light-on-surface-variant">
                    {swatch.label}
                  </span>
                  <span
                    id={swatch.hexId}
                    className="block font-body text-label-sm text-light-on-surface tabular-nums"
                  >
                    {swatch.color.toUpperCase()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Font Box */}
        <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Font
            </span>
            <span id="preview-font" className="font-body text-body-md text-light-on-surface">
              {font}
            </span>
          </div>
          <span className="font-headline text-headline-md text-light-on-surface-variant">Aa</span>
        </div>
      </div>

      {/* Bottom Status Summary Pills */}
      <div className="w-full max-w-[540px] grid grid-cols-1 min-[360px]:grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-lg bg-light-surface-card border border-light-outline-variant p-3 text-center min-w-0">
          <span className="block font-body text-label-sm text-light-on-surface-variant uppercase">
            Website
          </span>
          <span
            id="summary-website"
            className="block font-body text-label-md text-light-on-surface truncate"
          >
            {hasWebsite ? 'Connected' : 'Pending link'}
          </span>
        </div>
        <div className="rounded-lg bg-light-surface-card border border-light-outline-variant p-3 text-center min-w-0">
          <span className="block font-body text-label-sm text-light-on-surface-variant uppercase">
            Palette
          </span>
          <span className="block font-body text-label-md text-light-on-surface tabular-nums truncate">
            3 colors
          </span>
        </div>
        <div className="rounded-lg bg-light-surface-card border border-light-outline-variant p-3 text-center min-w-0">
          <span className="block font-body text-label-sm text-light-on-surface-variant uppercase">
            Font
          </span>
          <span
            id="summary-font"
            className="block font-body text-label-md text-light-on-surface truncate"
          >
            {font}
          </span>
        </div>
      </div>
    </section>
  );
}

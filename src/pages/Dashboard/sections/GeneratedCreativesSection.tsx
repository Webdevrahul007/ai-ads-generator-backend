import { Link } from '@tanstack/react-router';
import { ArrowRight, Play } from 'lucide-react';
import { MediaImage } from '../../../components/common';
import type {
  DashboardCreativeBadge,
  DashboardCreativeItem,
} from '../../../utils';

interface GeneratedCreativesSectionProps {
  creatives: readonly DashboardCreativeItem[];
  onPreviewCreative: (creative: DashboardCreativeItem) => void;
}

function badgeClassName(tone: DashboardCreativeBadge['tone']): string {
  switch (tone) {
    case 'mint':
      return 'bg-pastel-mint text-success px-2.5';
    case 'blue':
      return 'bg-pastel-blue text-light-on-surface px-2';
    case 'yellow':
      return 'bg-pastel-yellow text-light-on-surface px-2';
    case 'pink':
      return 'bg-pastel-pink text-light-on-surface px-2';
  }
}

export function GeneratedCreativesSection({
  creatives,
  onPreviewCreative,
}: GeneratedCreativesSectionProps) {
  return (
    <article className="xl:col-span-8 rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            AI Generated Creatives &amp; Previews
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Recent AI Generated Creatives
          </p>
        </div>

        <Link
          to="/library"
          className="inline-flex items-center gap-1 rounded-full bg-light-surface-container px-3.5 py-1.5 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow transition-colors"
        >
          <span>View All</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div
        id="creatives-grid"
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        {creatives.map((creative) => (
          <div
            key={creative.id}
            data-title={creative.title}
            className="creative-card rounded-lg bg-light-surface border border-light-outline-variant overflow-hidden flex flex-col justify-between"
          >
            <div>
              <div className="relative aspect-video bg-light-surface-container overflow-hidden">
                <MediaImage
                  src={creative.image}
                  alt={`${creative.title} preview`}
                  className="w-full h-full object-cover"
                />
                {creative.isVideo && (
                  <button
                    type="button"
                    aria-label={`Play ${creative.title}`}
                    onClick={() => onPreviewCreative(creative)}
                    className="absolute inset-0 flex items-center justify-center bg-light-primary/20 hover:bg-light-primary/35 transition-colors"
                  >
                    <span className="w-10 h-10 rounded-full bg-light-surface-card/95 text-light-on-surface flex items-center justify-center shadow-sm">
                      <Play
                        className="w-4 h-4 fill-current ml-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                )}
              </div>

              <div className="p-3.5 flex flex-col gap-1">
                <h3 className="font-headline text-label-lg text-light-on-surface">
                  {creative.title}
                </h3>
                <p className="font-body text-label-sm text-light-on-surface-variant">
                  {creative.subtitle}
                </p>
              </div>
            </div>

            <div className="px-3.5 pb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1 min-w-0">
                {creative.badges.map((badge) => (
                  <span
                    key={`${creative.id}-${badge.label}`}
                    className={`rounded-full py-0.5 font-body text-label-sm shrink-0 ${badgeClassName(badge.tone)}`}
                  >
                    {badge.label}
                  </span>
                ))}
              </div>

              <button
                type="button"
                aria-label={`Preview ${creative.title}`}
                onClick={() => onPreviewCreative(creative)}
                className="rounded-full bg-light-surface-card border border-light-outline-variant px-3 py-1 font-body text-label-sm text-light-on-surface hover:bg-light-surface-container transition-colors shrink-0"
              >
                Preview
              </button>
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}

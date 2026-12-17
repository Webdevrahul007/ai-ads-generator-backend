import { MEDIA_URLS } from '../../../assets/mediaUrls';
import { MediaImage } from '../../../components/common';

interface LoginShowcasePanelProps {
  brandKitsCount: number;
  creditsRemaining: number;
  connectedChannels: number;
}

export function LoginShowcasePanel({
  brandKitsCount,
  creditsRemaining,
  connectedChannels,
}: LoginShowcasePanelProps) {
  return (
    <aside
      aria-label="Workspace snapshot"
      className="lg:col-span-6 bg-light-surface-container p-6 sm:p-10 lg:p-14 flex items-center justify-center"
    >
      <div className="w-full max-w-[480px] flex flex-col gap-6">
        <div className="rounded-xl bg-light-surface-card border border-light-outline-variant p-4 shadow-sm flex flex-col gap-4">
          <div className="relative rounded-lg overflow-hidden aspect-[4/3] bg-light-surface-container">
            <MediaImage
              src={MEDIA_URLS.IMG_13}
              alt="crumb&co seasonal campaign creative"
              className="w-full h-full object-cover"
            />
            <span className="absolute top-3 left-3 rounded-full bg-pastel-mint px-3 py-1 font-body text-label-sm text-success">
              Synced to Meta Ads
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="block font-headline text-label-lg text-light-on-surface">
                crumb&amp;co — Holiday Batch
              </span>
              <span className="block font-body text-body-sm text-light-on-surface-variant">
                12 creatives ready · Last edited 2h ago
              </span>
            </div>
            <span className="rounded-full bg-pastel-yellow px-3 py-1 font-body text-label-sm text-light-on-surface tabular-nums shrink-0">
              4.1% CTR
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-lg bg-light-surface-card border border-light-outline-variant p-3.5">
            <span className="block font-headline text-headline-sm text-light-on-surface tabular-nums">
              {brandKitsCount}
            </span>
            <span className="block font-body text-label-sm text-light-on-surface-variant">
              Active Brand Kits
            </span>
          </div>
          <div className="rounded-lg bg-light-surface-card border border-light-outline-variant p-3.5">
            <span className="block font-headline text-headline-sm text-light-on-surface tabular-nums">
              {creditsRemaining.toLocaleString()}
            </span>
            <span className="block font-body text-label-sm text-light-on-surface-variant">
              Credits remaining
            </span>
          </div>
          <div className="rounded-lg bg-light-surface-card border border-light-outline-variant p-3.5">
            <span className="block font-headline text-headline-sm text-light-on-surface tabular-nums">
              {connectedChannels}
            </span>
            <span className="block font-body text-label-sm text-light-on-surface-variant">
              Connected channels
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}

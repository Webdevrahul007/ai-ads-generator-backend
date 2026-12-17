import { Clapperboard, Globe, Image as ImageIcon, Play, Sparkles, Video } from 'lucide-react';
import { MediaImage } from '../../../components/common';
import {
  DASHBOARD_PUBLIC_AD_TABS,
  filterDashboardPublicAds,
  getDashboardPublicAdCounts,
  type DashboardPublicAdCategory,
  type DashboardPublicAdFormat,
  type DashboardPublicAdItem,
} from '../../../utils';

interface PublicAdsShowcaseSectionProps {
  items: readonly DashboardPublicAdItem[];
  activeCategory: DashboardPublicAdCategory;
  onChangeCategory: (category: DashboardPublicAdCategory) => void;
  onPreviewPublicAd: (item: DashboardPublicAdItem) => void;
  onRemixPublicAd: (item: DashboardPublicAdItem) => void;
}

function formatBadgeMeta(format: DashboardPublicAdFormat): {
  label: string;
  className: string;
} {
  switch (format) {
    case 'image':
      return {
        label: 'Image Ad',
        className: 'bg-pastel-pink text-light-on-surface',
      };
    case 'video':
      return {
        label: 'Video Ad',
        className: 'bg-pastel-yellow text-light-on-surface',
      };
    case 'ugc':
      return {
        label: 'UGC Ad',
        className: 'bg-pastel-blue text-light-on-surface',
      };
  }
}

function TabIcon({ id }: { id: DashboardPublicAdCategory }) {
  if (id === 'image') {
    return <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
  if (id === 'video') {
    return <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
  if (id === 'ugc') {
    return <Clapperboard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
  return <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
}

export function PublicAdsShowcaseSection({
  items,
  activeCategory,
  onChangeCategory,
  onPreviewPublicAd,
  onRemixPublicAd,
}: PublicAdsShowcaseSectionProps) {
  const counts = getDashboardPublicAdCounts(items);
  const filteredItems = filterDashboardPublicAds(items, activeCategory);

  return (
    <section
      id="public-ads"
      className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Public Ads Showcase
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-pastel-mint px-2.5 py-0.5 font-body text-label-sm text-success whitespace-nowrap shrink-0">
              <Globe className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Public</span>
            </span>
          </div>
          <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant">
            Browse public Image Ads, Video Ads, and UGC Ads ready to preview or remix
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter public ads by format"
          className="inline-flex flex-wrap items-center gap-1 rounded-2xl sm:rounded-full bg-light-surface border border-light-outline-variant p-1"
        >
          {DASHBOARD_PUBLIC_AD_TABS.map((tab) => {
            const isSelected = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onChangeCategory(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-body text-label-sm transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-pastel-yellow border border-light-primary text-light-on-surface font-medium shadow-2xs'
                    : 'border border-transparent text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container'
                }`}
              >
                <TabIcon id={tab.id} />
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.25 text-[11px] leading-tight tabular-nums ${
                    isSelected
                      ? 'bg-light-surface-card/85 text-light-on-surface'
                      : 'bg-light-surface-container text-light-on-surface-variant'
                  }`}
                >
                  {counts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        id="public-ads-grid"
        role="tabpanel"
        aria-label={`Public ${activeCategory === 'all' ? 'ads' : `${activeCategory} ads`}`}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {filteredItems.map((item) => {
          const badge = formatBadgeMeta(item.format);
          const isMotion = item.format !== 'image';

          return (
            <article
              key={item.id}
              data-public-format={item.format}
              className="rounded-lg bg-light-surface border border-light-outline-variant overflow-hidden flex flex-col justify-between transition-colors hover:border-light-primary/40"
            >
              <div>
                <div className="relative aspect-video bg-light-surface-container overflow-hidden">
                  <MediaImage
                    src={item.image}
                    alt={`${item.title} — ${badge.label}`}
                    className="w-full h-full object-cover"
                  />

                  {isMotion && (
                    <button
                      type="button"
                      aria-label={`Play ${item.title}`}
                      onClick={() => onPreviewPublicAd(item)}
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

                  {item.duration && (
                    <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-light-primary/80 px-2 py-0.5 font-body text-[11px] font-medium text-light-on-primary tabular-nums">
                      {item.duration}
                    </span>
                  )}
                </div>

                <div className="p-3.5 flex flex-col gap-1">
                  <h3 className="font-headline text-label-lg text-light-on-surface line-clamp-1">
                    {item.title}
                  </h3>
                  <p className="font-body text-label-sm text-light-on-surface-variant line-clamp-1">
                    {item.brand} · {item.ratio} · {item.platformTag}
                  </p>
                </div>
              </div>

              <div className="px-3.5 pb-3.5 flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 font-body text-label-sm whitespace-nowrap shrink-0 ${badge.className}`}
                >
                  {badge.label}
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`Preview ${item.title}`}
                    onClick={() => onPreviewPublicAd(item)}
                    className="rounded-full bg-light-surface-card border border-light-outline-variant px-2.5 py-1 font-body text-label-sm text-light-on-surface hover:bg-light-surface-container transition-colors"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    aria-label={`Remix ${item.title}`}
                    onClick={() => onRemixPublicAd(item)}
                    className="inline-flex items-center gap-1 rounded-full bg-light-primary px-2.5 py-1 font-body text-label-sm text-light-on-primary hover:opacity-90 transition-opacity"
                  >
                    <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Remix</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

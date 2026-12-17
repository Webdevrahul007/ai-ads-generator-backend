import { useMemo, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { FolderOpen, RotateCcw, Search, SearchX, Sparkles, Upload } from 'lucide-react';
import { EmptyStateSection, MediaImage } from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import type { LibraryItem } from '../types';
import {
  filterLibraryItems,
  formatEmptyCountLabel,
  getMediaAspectClass,
  PAGE_EMPTY_STATE_PRESETS,
  resolveEmptyStateMode,
} from '../utils';

const TYPE_TABS = [
  { id: 'all', label: 'All Assets' },
  { id: 'ugc', label: 'UGC Video' },
  { id: 'image', label: 'AI Image' },
  { id: 'video', label: 'AI Video' },
] as const;

export function MyLibraryPage() {
  const navigate = useNavigate();
  const { libraryItems, updateUgcDraft, showToast } = useAdCrexStore();

  const [typeFilter, setTypeFilter] = useState<'all' | 'ugc' | 'image' | 'video'>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  const availableBrands = useMemo(() => {
    const set = new Set<string>(['Velo Nord', 'crumb&co', 'Dewy Lab', 'Kindred', 'Fizzwell']);
    libraryItems.forEach((item) => set.add(item.brand));
    return Array.from(set);
  }, [libraryItems]);

  const filteredItems = useMemo(
    () => filterLibraryItems(libraryItems, typeFilter, query, brandFilter),
    [libraryItems, typeFilter, query, brandFilter],
  );

  const emptyStateMode = resolveEmptyStateMode(libraryItems.length, filteredItems.length);

  const badgeBgForType = (type: LibraryItem['type']) => {
    if (type === 'ugc') return 'bg-pastel-yellow';
    if (type === 'video') return 'bg-pastel-blue';
    return 'bg-pastel-pink';
  };

  const resetFilters = () => {
    setTypeFilter('all');
    setBrandFilter('all');
    setQuery('');
  };

  const handleRemix = (item: LibraryItem) => {
    if (item.type === 'ugc') {
      updateUgcDraft({
        brandKit: item.brand,
        script: item.promptOrScript || item.title,
        ratio: item.ratio === '16:9' ? '16:9' : item.ratio === '1:1' ? '1:1' : '9:16',
      });
      showToast(`Opened "${item.title}" in UGC Studio`);
      navigate({ to: '/ugc-ads' });
      return;
    }
    if (item.type === 'image') {
      showToast(`Remixing "${item.title}" in AI Image Ads`);
      navigate({ to: '/ai-image-ads' });
      return;
    }
    showToast(`Remixing "${item.title}" in AI Video Ads`);
    navigate({ to: '/ai-video-ads' });
  };

  if (emptyStateMode === 'empty') {
    const preset = PAGE_EMPTY_STATE_PRESETS.library;
    return (
      <main
        id="empty-library"
        className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto flex flex-col gap-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
              My Library
            </h1>
            <p className="mt-1 font-body text-body-md text-light-on-surface-variant text-pretty">
              All generated UGC videos, AI images, and SEO articles will be saved here.
            </p>
          </div>
          <span className="inline-flex self-start sm:self-auto items-center gap-2 rounded-full bg-light-surface-container px-4 py-2 font-body text-label-md text-light-on-surface-variant tabular-nums">
            <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{formatEmptyCountLabel(libraryItems.length, 'saved asset')}</span>
          </span>
        </div>

        <EmptyStateSection
          title={preset.title}
          description={preset.description}
          primaryAction={{
            label: preset.primaryLabel,
            to: '/ugc-ads',
          }}
          secondaryAction={{
            label: preset.secondaryLabel ?? 'Import Brand URL',
            to: '/brand-creation',
          }}
          ariaLabel="Empty library state"
          testId="library-empty-state"
        />
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1280px] w-full mx-auto flex flex-col gap-6">
      {/* Header + Search */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            My Library
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1 text-pretty">
            Browse, remix, and export every UGC video, AI image, and ad variant you’ve generated.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-full bg-light-surface-card border border-light-outline-variant px-3.5 py-2 min-w-0 w-full sm:w-auto">
            <Search className="w-4 h-4 text-light-on-surface-variant shrink-0" aria-hidden="true" />
            <input
              id="library-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ads or brands..."
              className="bg-transparent border-0 focus:outline-none font-body text-body-sm text-light-on-surface w-full min-w-0 sm:w-52"
            />
          </div>

          <select
            id="brand-filter"
            aria-label="Filter by brand"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="rounded-full bg-light-surface-card border border-light-outline-variant px-4 py-2 font-body text-label-md text-light-on-surface focus:outline-none focus:border-light-primary"
          >
            <option value="all">All Brands</option>
            {availableBrands.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </select>

          <Link
            to="/ads-upload"
            className="inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary px-4 py-2 font-body text-label-md whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
          >
            <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Upload Ad</span>
          </Link>
        </div>
      </section>

      {/* Category Filter Tabs */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {TYPE_TABS.map((tab) => {
            const active = typeFilter === tab.id;
            const label =
              tab.id === 'all' ? `${tab.label} (${libraryItems.length})` : tab.label;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`lib-tab rounded-full px-4 py-1.5 font-body text-label-md transition-colors ${
                  active
                    ? 'bg-pastel-yellow border border-light-primary text-light-on-surface'
                    : 'bg-light-surface-card border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <span id="library-count" className="font-body text-label-sm text-light-on-surface-variant">
          Showing {filteredItems.length} creative{filteredItems.length === 1 ? '' : 's'}
        </span>
      </section>

      {/* Asset Grid */}
      {emptyStateMode === 'no-matches' ? (
        <EmptyStateSection
          compact
          showShortcuts={false}
          icon={<SearchX className="w-6 h-6" aria-hidden="true" />}
          title={PAGE_EMPTY_STATE_PRESETS.libraryFiltered.title}
          description={PAGE_EMPTY_STATE_PRESETS.libraryFiltered.description}
          primaryAction={{
            label: PAGE_EMPTY_STATE_PRESETS.libraryFiltered.primaryLabel,
            onClick: resetFilters,
            icon: <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />,
          }}
          secondaryAction={{
            label: PAGE_EMPTY_STATE_PRESETS.libraryFiltered.secondaryLabel ?? 'Create New Ad',
            to: '/ugc-ads',
            icon: <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />,
          }}
          ariaLabel="No matching creatives state"
          testId="library-no-matches-state"
        />
      ) : (
        <section className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              data-ratio={item.ratio}
              className="lib-card mb-4 break-inside-avoid rounded-lg bg-light-surface-card border border-light-outline-variant overflow-hidden flex flex-col"
            >
              <div
                data-testid="library-media-frame"
                data-ratio={item.ratio}
                className={`relative w-full bg-light-surface-container overflow-hidden ${getMediaAspectClass(
                  item.ratio,
                )}`}
              >
                <MediaImage
                  src={item.image}
                  alt={item.title}
                  className={`absolute inset-0 w-full h-full object-cover ${
                    item.ratio === '16:9' ? 'object-[50%_22%]' : 'object-top'
                  }`}
                />
                <span
                  className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 font-body text-label-sm text-light-on-surface ${badgeBgForType(
                    item.type,
                  )}`}
                >
                  {item.badgeLabel ?? `${item.type.toUpperCase()} ${item.ratio}`}
                </span>
                <span className="absolute top-2.5 right-2.5 rounded-full bg-pastel-mint px-2.5 py-0.5 font-body text-label-sm text-success">
                  {item.status ?? 'Ready'}
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h2 className="font-headline text-body-lg text-light-on-surface truncate">
                    {item.title}
                  </h2>
                  <span className="font-body text-label-sm text-light-on-surface-variant">
                    {item.brand} · {item.channel ?? 'Paid Social'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
                  <span className="font-body text-label-sm text-light-outline tabular-nums">
                    {item.ageLabel ?? 'Just now'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleRemix(item)}
                      className="rounded-full bg-light-surface-container px-2.5 py-1 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow transition-colors"
                    >
                      Remix
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        showToast(`Exported "${item.title}" (${item.ratio})`)
                      }
                      className="rounded-full bg-light-primary text-light-on-primary px-2.5 py-1 font-body text-label-sm"
                    >
                      Export
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}

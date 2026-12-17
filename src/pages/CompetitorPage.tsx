import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Radar, RotateCcw, Search, Sparkles } from 'lucide-react';
import {
  COMPETITOR_ADS,
  TRACKED_COMPETITORS,
  type CompetitorAd,
  type TrackedCompetitor,
} from '../assets/catalog';
import { MEDIA_URLS } from '../assets/mediaUrls';
import { EmptyStateSection, MediaImage } from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import {
  formatEmptyCountLabel,
  PAGE_EMPTY_STATE_PRESETS,
  readStorage,
  resolveEmptyStateMode,
  STORAGE_KEYS,
  writeStorage,
} from '../utils';

const CHANNELS = ['all', 'Meta', 'TikTok', 'YouTube'] as const;

export function CompetitorPage() {
  const navigate = useNavigate();
  const { updateUgcDraft, showToast, startGlobalLoading, stopGlobalLoading } = useAdCrexStore();

  const [tracked, setTracked] = useState<TrackedCompetitor[]>(() =>
    readStorage<TrackedCompetitor[]>(STORAGE_KEYS.trackedCompetitors, TRACKED_COMPETITORS),
  );
  const [competitorAds, setCompetitorAds] = useState<CompetitorAd[]>(() =>
    readStorage<CompetitorAd[]>(STORAGE_KEYS.competitorAds, COMPETITOR_ADS),
  );
  const [searchInput, setSearchInput] = useState('');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [statusLabel, setStatusLabel] = useState('Sorted by longest active run');
  const [scanning, setScanning] = useState(false);

  const filteredAds = useMemo(() => {
    if (channelFilter === 'all') return competitorAds;
    return competitorAds.filter((ad) => ad.platform === channelFilter);
  }, [channelFilter, competitorAds]);

  const emptyStateMode = resolveEmptyStateMode(competitorAds.length, filteredAds.length);

  const focusCompetitorInput = () => {
    const input = document.getElementById('competitor-input');
    if (input) {
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      input.focus();
    }
  };

  const scanTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scanTimerRef.current !== null) window.clearTimeout(scanTimerRef.current);
      stopGlobalLoading('competitor-scan');
    };
  }, [stopGlobalLoading]);

  const handleTrackCompetitor = () => {
    const cleaned = searchInput.trim();
    if (!cleaned) {
      showToast('Enter a brand name or Ad Library URL to track');
      return;
    }
    setScanning(true);
    setStatusLabel('Scanning ad libraries…');
    startGlobalLoading({
      id: 'competitor-scan',
      mode: 'skeleton',
      label: 'Scanning competitor ad libraries…',
    });
    if (scanTimerRef.current !== null) window.clearTimeout(scanTimerRef.current);
    scanTimerRef.current = window.setTimeout(() => {
      const displayName = cleaned
        .replace(/^https?:\/\//i, '')
        .replace(/^www\./i, '')
        .split('/')[0];
      const alreadyTracked = tracked.some(
        (c) => c.name.toLowerCase() === displayName.toLowerCase(),
      );
      if (!alreadyTracked) {
        setTracked((prev) => {
          const next: TrackedCompetitor[] = [
            {
              id: `tc-${Date.now()}`,
              name: displayName,
              activeAds: 16,
              avgDays: 29,
              tag: 'UGC',
              badgeTone: 'yellow',
              image: MEDIA_URLS.IMG_17,
            },
            ...prev.slice(0, 2),
          ];
          writeStorage(STORAGE_KEYS.trackedCompetitors, next);
          return next;
        });
      }
      if (competitorAds.length === 0) {
        const seededAd: CompetitorAd = {
          id: `comp-ad-${Date.now()}`,
          competitor: displayName,
          platform: 'Meta',
          daysActive: 29,
          formatLabel: 'UGC Video · 9:16',
          ratio: '9:16',
          title: `${displayName} Top Performing Hook`,
          hook: `“Here is why everyone switched to ${displayName} this season—watch the 10-second side-by-side test.”`,
          image: MEDIA_URLS.IMG_17,
        };
        setCompetitorAds([seededAd]);
        writeStorage(STORAGE_KEYS.competitorAds, [seededAd]);
      }
      setScanning(false);
      setSearchInput('');
      setStatusLabel(`Synced ${displayName} · active ads`);
      stopGlobalLoading('competitor-scan');
      showToast(`Now tracking ${displayName} across Meta, TikTok & YouTube`);
      scanTimerRef.current = null;
    }, 600);
  };

  const badgeToneClass = (tone: TrackedCompetitor['badgeTone']) => {
    if (tone === 'blue') return 'bg-pastel-blue/40';
    if (tone === 'pink') return 'bg-pastel-pink/40';
    return 'bg-pastel-yellow/40';
  };

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1280px] w-full mx-auto flex flex-col gap-6">
      {/* Header + Track Competitor Input */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
              Competitor Ad Spy
            </h1>
            {emptyStateMode === 'empty' && (
              <span className="inline-flex items-center gap-2 rounded-full bg-light-surface-container px-3.5 py-1.5 font-body text-label-md text-light-on-surface-variant tabular-nums">
                <Radar className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{formatEmptyCountLabel(competitorAds.length, 'tracked ad')}</span>
              </span>
            )}
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Track winning ads across Meta, TikTok, and YouTube and clone their hooks with your Brand Kit.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-2xl sm:rounded-full bg-light-surface-card border border-light-outline-variant p-2 sm:p-1.5 min-w-0">
          <div className="flex items-center gap-2 pl-3 pr-2 py-1 flex-1 min-w-0">
            <Search className="w-4 h-4 text-light-on-surface-variant shrink-0" aria-hidden="true" />
            <input
              id="competitor-input"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleTrackCompetitor();
              }}
              placeholder="Brand or Ad Library URL..."
              className="bg-transparent border-0 focus:outline-none font-body text-body-sm text-light-on-surface w-full min-w-0 sm:w-56"
            />
          </div>
          <button
            id="track-competitor-btn"
            type="button"
            disabled={scanning}
            onClick={handleTrackCompetitor}
            className="rounded-full bg-light-primary text-light-on-primary px-4 py-2 font-body text-label-md whitespace-nowrap transition-transform duration-state-change hover:-translate-y-0.5 disabled:opacity-60"
          >
            {scanning ? 'Scanning…' : 'Track Competitor'}
          </button>
        </div>
      </section>

      {emptyStateMode === 'empty' ? (
        <EmptyStateSection
          icon={<Radar className="w-7 h-7" aria-hidden="true" />}
          title={PAGE_EMPTY_STATE_PRESETS.competitor.title}
          description={PAGE_EMPTY_STATE_PRESETS.competitor.description}
          primaryAction={{
            label: PAGE_EMPTY_STATE_PRESETS.competitor.primaryLabel,
            onClick: focusCompetitorInput,
          }}
          secondaryAction={{
            label: PAGE_EMPTY_STATE_PRESETS.competitor.secondaryLabel ?? 'Create Your First Ad',
            to: '/ugc-ads',
            icon: <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />,
          }}
          ariaLabel="Empty competitor spy state"
          testId="competitor-empty-state"
        />
      ) : (
        <>
          {/* Tracked Competitors Row */}
          {tracked.length > 0 && (
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {tracked.map((comp) => (
                <div
                  key={comp.id}
                  className={`rounded-lg ${badgeToneClass(comp.badgeTone)} border border-light-outline-variant p-4 flex items-center justify-between gap-3`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MediaImage
                      src={comp.image}
                      alt={comp.name}
                      className="w-11 h-11 rounded-md object-cover border border-light-outline-variant shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="block font-headline text-body-lg text-light-on-surface truncate">
                        {comp.name}
                      </span>
                      <span className="block font-body text-label-sm text-light-on-surface-variant tabular-nums">
                        {comp.activeAds} active ads · Avg {comp.avgDays}d
                      </span>
                    </div>
                  </div>
                  <span className="rounded-full bg-light-surface-card px-2.5 py-0.5 font-body text-label-sm text-light-on-surface shrink-0">
                    {comp.tag}
                  </span>
                </div>
              ))}
            </section>
          )}

          {/* Channel Filter Tabs */}
          <section className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {CHANNELS.map((ch) => {
                const active = channelFilter === ch;
                const label = ch === 'all' ? `All Channels (${competitorAds.length})` : ch;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => {
                      setChannelFilter(ch);
                      const count =
                        ch === 'all'
                          ? competitorAds.length
                          : competitorAds.filter((a) => a.platform === ch).length;
                      setStatusLabel(
                        ch === 'all'
                          ? 'Sorted by longest active run'
                          : `Showing ${count} active competitor ads`,
                      );
                    }}
                    className={`comp-tab rounded-full px-4 py-1.5 font-body text-label-md transition-colors ${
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
            <span id="comp-status" className="font-body text-label-sm text-light-on-surface-variant">
              {statusLabel}
            </span>
          </section>

          {/* Winning Competitor Ads Grid */}
          {emptyStateMode === 'no-matches' ? (
            <EmptyStateSection
              compact
              showShortcuts={false}
              icon={<Radar className="w-6 h-6" aria-hidden="true" />}
              title={PAGE_EMPTY_STATE_PRESETS.competitorFiltered.title}
              description={PAGE_EMPTY_STATE_PRESETS.competitorFiltered.description}
              primaryAction={{
                label: PAGE_EMPTY_STATE_PRESETS.competitorFiltered.primaryLabel,
                onClick: () => {
                  setChannelFilter('all');
                  setStatusLabel('Sorted by longest active run');
                },
                icon: <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />,
              }}
              secondaryAction={{
                label:
                  PAGE_EMPTY_STATE_PRESETS.competitorFiltered.secondaryLabel ??
                  'Track a Competitor',
                onClick: focusCompetitorInput,
                icon: <Search className="w-4 h-4 shrink-0" aria-hidden="true" />,
              }}
              ariaLabel="No matching competitor ads state"
              testId="competitor-no-matches-state"
            />
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredAds.map((ad) => (
                <article
                  key={ad.id}
                  className="comp-card rounded-lg bg-light-surface-card border border-light-outline-variant overflow-hidden flex flex-col"
                >
                  <div className="relative aspect-[16/10] bg-light-surface-container overflow-hidden">
                    <MediaImage
                      src={ad.image}
                      alt={`${ad.competitor} winning ad`}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 rounded-full bg-light-surface-card/90 px-2.5 py-0.5 font-body text-label-sm text-light-on-surface">
                      {ad.platform}
                    </span>
                    <span className="absolute top-3 right-3 rounded-full bg-pastel-mint px-2.5 py-0.5 font-body text-label-sm text-success tabular-nums">
                      Active {ad.daysActive}d
                    </span>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="flex flex-col gap-1.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant">
                        {ad.competitor} · {ad.formatLabel}
                      </span>
                      <h2 className="font-headline text-body-lg text-light-on-surface">
                        {ad.title}
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {ad.hook}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const cleanHook = ad.hook.replace(/^[“"]|[”"]$/g, '');
                        updateUgcDraft({
                          script: cleanHook,
                          ratio:
                            ad.ratio === '16:9' ? '16:9' : ad.ratio === '1:1' ? '1:1' : '9:16',
                        });
                        showToast(`Cloned "${ad.title}" hook into UGC Studio`);
                        navigate({ to: '/ugc-ads' });
                      }}
                      className="text-center rounded-full bg-light-primary text-light-on-primary py-2.5 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5"
                    >
                      Clone Hook to My Brand
                    </button>
                  </div>
                </article>
              ))}
            </section>
          )}
        </>
      )}
    </main>
  );
}

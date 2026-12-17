import { AdCrexLogo } from './AdCrexLogo';
import { TopLoadingProgressBar } from './TopLoadingProgressBar';

export interface WorkspaceLoadingSkeletonProps {
  label?: string | null;
}

const CARD_VARIANTS = [
  { titleWidth: 'w-3/4', subtitleWidth: 'w-1/2', metaWidth: 'w-20' },
  { titleWidth: 'w-4/5', subtitleWidth: 'w-2/3', metaWidth: 'w-24' },
  { titleWidth: 'w-2/3', subtitleWidth: 'w-1/2', metaWidth: 'w-16' },
] as const;

const LIST_ROWS = [
  { titleWidth: 'w-48', subtitleWidth: 'w-32', withBorder: false },
  { titleWidth: 'w-56', subtitleWidth: 'w-28', withBorder: true },
  { titleWidth: 'w-44', subtitleWidth: 'w-36', withBorder: true },
] as const;

export function WorkspaceLoadingSkeleton({ label }: WorkspaceLoadingSkeletonProps) {
  return (
    <main
      id="global-loading-skeleton"
      data-testid="global-loading-skeleton"
      className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto flex flex-col gap-6"
      aria-busy="true"
      aria-label={label || 'Loading page content'}
    >
      <span className="sr-only" role="status" aria-live="polite">
        {label || 'Loading page content'}
      </span>

      {/* Page Header Skeleton */}
      <section
        aria-hidden="true"
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div className="flex flex-col gap-2.5 min-w-0">
          <div className="h-9 w-64 max-w-full rounded-lg bg-light-surface-container-high animate-pulse" />
          <div className="h-4 w-80 max-w-full rounded-full bg-light-surface-container animate-pulse" />
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="h-10 w-28 rounded-full bg-light-surface-card border border-light-outline-variant animate-pulse" />
          <div className="h-10 w-36 rounded-full bg-light-surface-container-high animate-pulse" />
        </div>
      </section>

      {/* Filter / Tab Pills Skeleton */}
      <section aria-hidden="true" className="flex flex-wrap items-center gap-2.5">
        <div className="h-9 w-24 rounded-full bg-light-surface-container-high animate-pulse" />
        <div className="h-9 w-28 rounded-full bg-light-surface-card border border-light-outline-variant animate-pulse" />
        <div className="h-9 w-24 rounded-full bg-light-surface-card border border-light-outline-variant animate-pulse" />
        <div className="h-9 w-32 rounded-full bg-light-surface-card border border-light-outline-variant animate-pulse" />
      </section>

      {/* 3-Column Content Card Skeletons */}
      <section aria-hidden="true" className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
        {CARD_VARIANTS.map((card, index) => (
          <div
            key={index}
            data-skeleton-card="true"
            className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 flex flex-col gap-4 shadow-sm"
          >
            <div className="h-44 w-full rounded-lg bg-light-surface-container animate-pulse" />
            <div className="flex flex-col gap-2">
              <div
                className={`h-5 ${card.titleWidth} rounded-full bg-light-surface-container-high animate-pulse`}
              />
              <div
                className={`h-4 ${card.subtitleWidth} rounded-full bg-light-surface-container animate-pulse`}
              />
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-full bg-light-surface-container animate-pulse shrink-0" />
                <div
                  className={`h-3.5 ${card.metaWidth} rounded-full bg-light-surface-container animate-pulse`}
                />
              </div>
              <div className="h-8 w-20 rounded-full bg-light-surface-container-high animate-pulse shrink-0" />
            </div>
          </div>
        ))}
      </section>

      {/* Table / List Rows Skeleton */}
      <section
        aria-hidden="true"
        className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 flex flex-col gap-4 shadow-sm"
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-light-outline-variant">
          <div className="h-5 w-40 max-w-full rounded-full bg-light-surface-container-high animate-pulse" />
          <div className="h-4 w-24 rounded-full bg-light-surface-container animate-pulse shrink-0" />
        </div>

        <div className="flex flex-col gap-3">
          {LIST_ROWS.map((row, index) => (
            <div
              key={index}
              data-skeleton-row="true"
              className={`flex items-center justify-between gap-3 sm:gap-4 py-2 ${
                row.withBorder ? 'border-t border-light-outline-variant' : ''
              }`}
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-light-surface-container animate-pulse shrink-0" />
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <div
                    className={`h-4 ${row.titleWidth} max-w-full rounded-full bg-light-surface-container-high animate-pulse`}
                  />
                  <div
                    className={`h-3 ${row.subtitleWidth} max-w-full rounded-full bg-light-surface-container animate-pulse`}
                  />
                </div>
              </div>
              <div className="h-7 w-20 rounded-full bg-light-surface-container animate-pulse shrink-0" />
              <div className="hidden min-[380px]:block h-4 w-16 rounded-full bg-light-surface-container-high animate-pulse shrink-0" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

export function FullPageLoadingSkeleton({ label }: WorkspaceLoadingSkeletonProps) {
  return (
    <div
      data-testid="full-page-loading-skeleton"
      className="min-h-screen flex flex-col lg:flex-row overflow-x-clip bg-light-surface text-light-on-surface"
    >
      <TopLoadingProgressBar active progress={68} label={label} />

      {/* Persistent Left App Sidebar Skeleton */}
      <aside className="hidden lg:flex lg:w-[248px] lg:shrink-0 flex-col justify-between bg-light-surface-card border-r border-light-outline-variant p-4 sticky top-0 min-h-screen">
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between px-2 pt-1">
            <div className="flex items-center">
              <AdCrexLogo className="h-7 w-auto object-contain" />
            </div>
            <span
              className="w-8 h-8 rounded-full bg-light-surface-container animate-pulse"
              aria-hidden="true"
            />
          </div>

          <div className="flex flex-col gap-2 px-1" aria-hidden="true">
            <div className="h-10 w-full rounded-full bg-light-surface-container-high animate-pulse" />
          </div>

          <div className="flex flex-col gap-2.5 px-1" aria-hidden="true">
            <div className="h-3 w-16 rounded-full bg-light-surface-container animate-pulse mx-2" />
            <div className="h-9 w-full rounded-full bg-light-surface-container animate-pulse" />
            <div className="h-9 w-11/12 rounded-full bg-light-surface-container animate-pulse" />
            <div className="h-9 w-5/6 rounded-full bg-light-surface-container animate-pulse" />
          </div>

          <div className="flex flex-col gap-2.5 px-1" aria-hidden="true">
            <div className="h-3 w-20 rounded-full bg-light-surface-container animate-pulse mx-2" />
            <div className="h-9 w-full rounded-full bg-light-surface-container animate-pulse" />
            <div className="h-9 w-10/12 rounded-full bg-light-surface-container animate-pulse" />
            <div className="h-9 w-11/12 rounded-full bg-light-surface-container animate-pulse" />
            <div className="h-9 w-4/5 rounded-full bg-light-surface-container animate-pulse" />
          </div>
        </div>

        <div
          className="px-2 pt-4 border-t border-light-outline-variant flex items-center gap-2"
          aria-hidden="true"
        >
          <div className="h-3 w-20 rounded-full bg-light-surface-container animate-pulse" />
          <div className="h-3 w-12 rounded-full bg-light-surface-container animate-pulse" />
        </div>
      </aside>

      {/* Main App Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-40 bg-light-surface border-b border-light-outline-variant px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="h-8 w-36 rounded-full bg-light-surface-card border border-light-outline-variant animate-pulse"
              aria-hidden="true"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className="hidden sm:block w-9 h-9 rounded-full bg-light-surface-card border border-light-outline-variant animate-pulse"
              aria-hidden="true"
            />
            <div
              className="hidden md:block h-9 w-40 rounded-full bg-light-surface-card border border-light-outline-variant animate-pulse"
              aria-hidden="true"
            />
            <div
              className="h-9 w-36 rounded-full bg-light-surface-container-high animate-pulse"
              aria-hidden="true"
            />
          </div>
        </header>

        <WorkspaceLoadingSkeleton label={label} />
      </div>
    </div>
  );
}

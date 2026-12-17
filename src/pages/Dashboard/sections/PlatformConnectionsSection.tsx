import { Link } from '@tanstack/react-router';
import { Globe, MousePointerClick, Rocket } from 'lucide-react';
import type {
  DashboardPlatformConnection,
  DashboardPlatformId,
} from '../../../utils';

interface PlatformConnectionsSectionProps {
  platforms: readonly DashboardPlatformConnection[];
  onTogglePlatform: (id: DashboardPlatformId) => void;
}

function PlatformIcon({ id }: { id: DashboardPlatformId }) {
  if (id === 'meta') {
    return <Globe className="w-4 h-4" aria-hidden="true" />;
  }
  return <MousePointerClick className="w-4 h-4" aria-hidden="true" />;
}

export function PlatformConnectionsSection({
  platforms,
  onTogglePlatform,
}: PlatformConnectionsSectionProps) {
  return (
    <article
      id="publisher"
      className="xl:col-span-4 rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-sm"
    >
      <div className="flex flex-col gap-4">
        <h2 className="font-headline text-headline-sm text-light-on-surface">
          Publishing &amp; Platform Connections
        </h2>

        <div className="flex flex-col gap-3">
          {platforms.map((platform) => (
            <div
              key={platform.id}
              className="rounded-lg bg-light-surface border border-light-outline-variant p-3 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-full ${platform.iconBgClass} flex items-center justify-center text-light-on-surface shrink-0`}
                >
                  <PlatformIcon id={platform.id} />
                </div>
                <div className="min-w-0">
                  <div className="font-body text-label-md text-light-on-surface">
                    {platform.name}
                  </div>
                  <div className="font-body text-label-sm text-light-on-surface-variant">
                    {platform.active
                      ? platform.connectedSubtitle
                      : platform.pausedSubtitle}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`rounded-full px-2 py-0.5 font-body text-label-sm transition-colors ${
                    platform.active
                      ? 'bg-pastel-mint text-success'
                      : 'bg-light-surface-container text-light-on-surface-variant'
                  }`}
                >
                  {platform.active ? 'Active' : 'Paused'}
                </span>

                <button
                  type="button"
                  role="switch"
                  aria-checked={platform.active}
                  aria-label={`Toggle ${platform.name} connection`}
                  onClick={() => onTogglePlatform(platform.id)}
                  className={`w-10 h-6 rounded-full p-0.5 flex items-center transition-colors ${
                    platform.active
                      ? 'bg-light-primary justify-end'
                      : 'bg-light-outline-variant justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-light-surface-card shadow-sm" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <Link
        to="/ads-upload"
        className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-5 py-3 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5"
      >
        <Rocket className="w-4 h-4" aria-hidden="true" />
        <span>Publish &amp; Launch Campaigns</span>
      </Link>
    </article>
  );
}

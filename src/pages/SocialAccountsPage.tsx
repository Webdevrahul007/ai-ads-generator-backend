import {
  Briefcase,
  Camera,
  Megaphone,
  Pin,
  Play,
  Share2,
  Video,
} from 'lucide-react';
import type { SocialAccountItem } from '../assets/catalog';
import { EmptyStateSection } from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import { countConnectedAccounts, PAGE_EMPTY_STATE_PRESETS } from '../utils';

function ChannelIcon({ iconKey }: { iconKey: SocialAccountItem['iconKey'] }) {
  switch (iconKey) {
    case 'meta':
      return <Megaphone className="w-5 h-5 text-light-on-surface" />;
    case 'tiktok':
      return <Video className="w-5 h-5 text-light-on-surface" />;
    case 'youtube':
      return <Play className="w-5 h-5 text-success" />;
    case 'instagram':
      return <Camera className="w-5 h-5 text-light-on-surface" />;
    case 'linkedin':
      return <Briefcase className="w-5 h-5 text-light-on-surface" />;
    case 'pinterest':
      return <Pin className="w-5 h-5 text-light-on-surface" />;
  }
}

function iconBgClass(bg: SocialAccountItem['iconBg']): string {
  switch (bg) {
    case 'blue':
      return 'bg-pastel-blue';
    case 'yellow':
      return 'bg-pastel-yellow';
    case 'mint':
      return 'bg-pastel-mint';
    case 'pink':
      return 'bg-pastel-pink';
  }
}

export function SocialAccountsPage() {
  const {
    socialAccounts,
    toggleSocialAccount,
    trackingDefaults,
    toggleTrackingDefault,
    showToast,
  } = useAdCrexStore();

  const connectedCount = countConnectedAccounts(socialAccounts);

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1280px] w-full mx-auto flex flex-col gap-6">
      {/* Header + Connected Summary */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            Social Accounts
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Connect your ad accounts once to publish creatives, launch campaigns, and sync ROAS metrics.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-pastel-mint/60 border border-light-outline-variant px-4 py-2 self-start md:self-auto shrink-0 whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-success shrink-0" />
          <span id="connected-counter" className="font-body text-label-md text-light-on-surface">
            {connectedCount} of {socialAccounts.length} connected
          </span>
        </div>
      </section>

      {/* Channel Connection Grid */}
      {socialAccounts.length === 0 ? (
        <EmptyStateSection
          icon={<Share2 className="w-7 h-7" aria-hidden="true" />}
          title={PAGE_EMPTY_STATE_PRESETS.socialAccounts.title}
          description={PAGE_EMPTY_STATE_PRESETS.socialAccounts.description}
          primaryAction={{
            label: PAGE_EMPTY_STATE_PRESETS.socialAccounts.primaryLabel,
            to: '/ugc-ads',
          }}
          secondaryAction={{
            label: PAGE_EMPTY_STATE_PRESETS.socialAccounts.secondaryLabel ?? 'Import Brand URL',
            to: '/brand-creation',
          }}
          ariaLabel="Empty social accounts state"
          testId="social-accounts-empty-state"
        />
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {socialAccounts.map((account) => (
            <article
              key={account.id}
              className="social-card rounded-xl bg-light-surface-card border border-light-outline-variant p-6 flex flex-col justify-between gap-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-11 h-11 rounded-lg ${iconBgClass(
                      account.iconBg,
                    )} flex items-center justify-center shrink-0`}
                  >
                    <ChannelIcon iconKey={account.iconKey} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-headline text-body-lg text-light-on-surface">
                      {account.name}
                    </h2>
                    <span className="block font-body text-label-sm text-light-on-surface-variant break-words">
                      {account.handleOrSummary}
                    </span>
                  </div>
                </div>
                <span
                  className={`status-badge rounded-full px-2.5 py-0.5 font-body text-label-sm whitespace-nowrap shrink-0 ${
                    account.connected
                      ? 'bg-pastel-mint text-success'
                      : 'bg-light-surface-container text-light-on-surface-variant'
                  }`}
                >
                  {account.connected ? 'Connected' : 'Not connected'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  {account.channelSpec}
                </span>
                <button
                  type="button"
                  onClick={() => toggleSocialAccount(account.id)}
                  className={
                    account.connected
                      ? 'connect-toggle-btn rounded-full bg-light-surface-container border border-light-outline-variant px-4 py-1.5 font-body text-label-sm text-light-on-surface hover:bg-light-surface transition-colors whitespace-nowrap shrink-0'
                      : 'connect-toggle-btn rounded-full bg-light-primary text-light-on-primary px-4 py-1.5 font-body text-label-sm transition-transform duration-state-change hover:-translate-y-0.5 whitespace-nowrap shrink-0'
                  }
                >
                  {account.connected ? 'Disconnect' : 'Connect'}
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Auto-Publish Preferences Card */}
      <section className="rounded-xl bg-light-surface-card border border-light-outline-variant p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Publishing &amp; tracking defaults
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Automatically tag exported ads with UTM parameters and creative IDs.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <span className="block font-body text-label-md text-light-on-surface">
                Auto-tag UTMs
              </span>
              <span className="block font-body text-label-sm text-light-on-surface-variant">
                utm_source=adcrex_ai
              </span>
            </div>
            <input
              type="checkbox"
              checked={trackingDefaults.autoTagUtms}
              onChange={() => {
                toggleTrackingDefault('autoTagUtms');
                showToast('Updated UTM tagging preference');
              }}
              className="w-4 h-4 accent-[#141414]"
            />
          </label>

          <label className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <span className="block font-body text-label-md text-light-on-surface">
                Sync ROAS metrics
              </span>
              <span className="block font-body text-label-sm text-light-on-surface-variant">
                Hourly attribution pull
              </span>
            </div>
            <input
              type="checkbox"
              checked={trackingDefaults.syncRoasMetrics}
              onChange={() => {
                toggleTrackingDefault('syncRoasMetrics');
                showToast('Updated ROAS sync preference');
              }}
              className="w-4 h-4 accent-[#141414]"
            />
          </label>

          <label className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <span className="block font-body text-label-md text-light-on-surface">
                Spark Ad codes
              </span>
              <span className="block font-body text-label-sm text-light-on-surface-variant">
                Auto-request TikTok auth
              </span>
            </div>
            <input
              type="checkbox"
              checked={trackingDefaults.sparkAdCodes}
              onChange={() => {
                toggleTrackingDefault('sparkAdCodes');
                showToast('Updated TikTok Spark Ad preference');
              }}
              className="w-4 h-4 accent-[#141414]"
            />
          </label>
        </div>
      </section>
    </main>
  );
}

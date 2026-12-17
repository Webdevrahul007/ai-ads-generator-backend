import { Link } from '@tanstack/react-router';
import {
  ArrowLeft,
  Camera,
  Check,
  Download,
  ExternalLink,
  Film,
  Share,
  SlidersHorizontal,
  SquarePen,
  Upload,
} from 'lucide-react';
import { AdCrexLogo } from '../../../components/common';

export type BannerStyle = 'ink' | 'yellow' | 'blue';

interface SocialPreviewSidebarProps {
  returnTo: string;
  isVideo: boolean;
  platform: 'facebook' | 'google';
  quickEditOpen: boolean;
  customiseOpen: boolean;
  primaryCopy: string;
  bannerHeadline: string;
  showHeadlineStrip: boolean;
  bannerStyle: BannerStyle;
  publishedPlatform: 'facebook' | 'google' | null;
  publishCopy: { title: string; subtitle: string };
  latestShareId?: string | null;
  onToggleQuickEdit: () => void;
  onPrimaryCopyChange: (value: string) => void;
  onBannerHeadlineChange: (value: string) => void;
  onCustomiseClick: () => void;
  onToggleHeadlineStrip: () => void;
  onBannerStyleChange: (style: BannerStyle) => void;
  onShare: () => void;
  onDownload: () => void;
  onPublish: () => void;
}

export function SocialPreviewSidebar({
  returnTo,
  isVideo,
  platform,
  quickEditOpen,
  customiseOpen,
  primaryCopy,
  bannerHeadline,
  showHeadlineStrip,
  bannerStyle,
  publishedPlatform,
  publishCopy,
  latestShareId,
  onToggleQuickEdit,
  onPrimaryCopyChange,
  onBannerHeadlineChange,
  onCustomiseClick,
  onToggleHeadlineStrip,
  onBannerStyleChange,
  onShare,
  onDownload,
  onPublish,
}: SocialPreviewSidebarProps) {
  return (
    <aside className="lg:w-[324px] lg:shrink-0 bg-light-surface-card border-b lg:border-b-0 lg:border-r border-light-outline-variant p-5 flex flex-col justify-between gap-6 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto scrollbar-hidden">
      <div className="flex flex-col gap-6">
        {/* Top Bar: Logo + Back */}
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center shrink-0">
            <AdCrexLogo
              alt="AdCrex — Your Ultimate Ad Creation Hub"
              className="h-8 w-auto object-contain"
            />
          </Link>
          <Link
            id="social-preview-back-link"
            to={returnTo}
            className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container px-3 py-1.5 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back</span>
          </Link>
        </div>

        {/* AD CONTENT */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
          <div className="min-w-0">
            <span className="block font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Ad Content
            </span>
            <h1 className="font-headline text-[17px] leading-[22px] font-medium tracking-[-0.2px] text-light-on-surface">
              {isVideo ? 'Video Ad Preview' : 'Image Ad Preview'}
            </h1>
          </div>
          <Link
            to={returnTo}
            className="inline-flex items-center gap-1.5 rounded-full bg-light-surface border border-light-outline-variant px-2.5 py-1.5 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow transition-colors shrink-0 whitespace-nowrap"
          >
            {isVideo ? (
              <Film className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Generate New</span>
          </Link>
        </div>

        {/* EDIT TOOLS */}
        <div className="flex flex-col gap-2.5">
          <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            Edit Tools
          </span>

          <button
            id="toggle-quick-edit"
            type="button"
            aria-expanded={quickEditOpen}
            onClick={onToggleQuickEdit}
            className={`w-full rounded-lg border p-3.5 text-left flex items-start gap-3 transition-colors ${
              quickEditOpen
                ? 'bg-pastel-yellow/30 border-light-primary'
                : 'bg-light-surface border-light-outline-variant hover:border-light-primary'
            }`}
          >
            <SquarePen className="w-5 h-5 text-light-on-surface mt-0.5 shrink-0" aria-hidden="true" />
            <span className="flex flex-col gap-0.5">
              <span className="font-body text-label-md text-light-on-surface">Quick Edit</span>
              <span className="font-body text-label-sm text-light-on-surface-variant">
                Adjust text, headlines, and calls to action
              </span>
            </span>
          </button>

          {/* Collapsible Quick Edit Panel */}
          {quickEditOpen && (
            <div
              id="quick-edit-panel"
              className="rounded-lg bg-light-surface-container p-3.5 flex flex-col gap-2.5"
            >
              <label
                htmlFor="edit-primary-copy"
                className="font-body text-label-sm text-light-on-surface"
              >
                Primary Ad Copy
              </label>
              <textarea
                id="edit-primary-copy"
                rows={4}
                value={primaryCopy}
                onChange={(e) => onPrimaryCopyChange(e.target.value)}
                className="w-full rounded-md bg-light-surface-card border border-light-outline-variant p-2.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none resize-none"
              />
              <label
                htmlFor="edit-banner-headline"
                className="font-body text-label-sm text-light-on-surface"
              >
                Banner Headline
              </label>
              <input
                id="edit-banner-headline"
                type="text"
                value={bannerHeadline}
                onChange={(e) => onBannerHeadlineChange(e.target.value)}
                className="w-full rounded-md bg-light-surface-card border border-light-outline-variant px-2.5 py-1.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>
          )}

          <button
            id="toggle-customise-ads"
            type="button"
            aria-expanded={!isVideo ? undefined : customiseOpen}
            onClick={onCustomiseClick}
            className={`w-full rounded-lg border p-3.5 text-left flex items-start gap-3 transition-colors ${
              customiseOpen
                ? 'bg-pastel-blue/35 border-light-primary'
                : 'bg-light-surface border-light-outline-variant hover:border-light-primary'
            }`}
          >
            <SlidersHorizontal
              className="w-5 h-5 text-light-on-surface mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <span className="flex flex-col gap-0.5">
              <span className="font-body text-label-md text-light-on-surface">Customise Ads</span>
              <span className="font-body text-label-sm text-light-on-surface-variant">
                {isVideo
                  ? 'Visual editor with advanced design tools'
                  : 'Open Canvas SVG Editor · layers, transform & style'}
              </span>
            </span>
          </button>

          {customiseOpen && (
            <div
              id="customise-ads-panel"
              className="rounded-lg bg-light-surface-container p-3.5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-label-sm text-light-on-surface">
                  Headline Strip
                </span>
                <button
                  type="button"
                  aria-pressed={showHeadlineStrip}
                  onClick={onToggleHeadlineStrip}
                  className={`rounded-full px-3 py-1 font-body text-label-sm border transition-colors ${
                    showHeadlineStrip
                      ? 'bg-pastel-mint border-success/40 text-success'
                      : 'bg-light-surface-card border-light-outline-variant text-light-on-surface-variant'
                  }`}
                >
                  {showHeadlineStrip ? 'Visible' : 'Hidden'}
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface">Overlay Theme</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'ink', label: 'Ink' },
                      { id: 'yellow', label: 'Yellow' },
                      { id: 'blue', label: 'Blue' },
                    ] as const
                  ).map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={bannerStyle === theme.id}
                      onClick={() => onBannerStyleChange(theme.id)}
                      className={`rounded-full py-1.5 font-body text-label-sm border transition-colors ${
                        bannerStyle === theme.id
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-card text-light-on-surface border-light-outline-variant hover:border-light-primary'
                      }`}
                    >
                      {theme.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ACTIONS */}
        <div className="flex flex-col gap-2.5">
          <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            Actions
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onShare}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-light-surface border border-light-outline-variant px-4 py-2.5 font-body text-label-md text-light-on-surface hover:bg-light-surface-container transition-colors"
            >
              <Share className="w-4 h-4" aria-hidden="true" />
              <span>Share</span>
            </button>
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-light-surface border border-light-outline-variant px-4 py-2.5 font-body text-label-md text-light-on-surface hover:bg-light-surface-container transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download</span>
            </button>
          </div>
          {latestShareId && (
            <div
              data-testid="social-share-link-card"
              className="rounded-lg bg-light-surface-container border border-light-outline-variant px-3 py-2.5 flex items-center justify-between gap-2 min-w-0"
            >
              <span className="font-body text-label-sm text-light-on-surface-variant truncate min-w-0">
                /share/{latestShareId}
              </span>
              <Link
                to="/share/$id"
                params={{ id: latestShareId }}
                className="inline-flex items-center gap-1 font-body text-label-sm text-light-on-surface underline hover:text-accent shrink-0 whitespace-nowrap"
              >
                <span>Open</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>

        {/* PUBLISH */}
        <div className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant">
          <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            Publish
          </span>
          <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed text-balance">
            Publish your ad creative directly to your selected ad platform. This will create a new
            ad using the generated {isVideo ? 'video' : 'image'} and text.
          </p>
          <button
            id="publish-cta-btn"
            type="button"
            onClick={onPublish}
            className="w-full rounded-xl bg-light-primary text-light-on-primary px-4 py-3 flex items-center justify-center gap-2.5 transition-transform duration-state-change hover:-translate-y-0.5"
          >
            {publishedPlatform === platform ? (
              <Check
                className="w-5 h-5 text-pastel-yellow dark:text-light-on-primary shrink-0"
                aria-hidden="true"
              />
            ) : (
              <Upload className="w-5 h-5 shrink-0" aria-hidden="true" />
            )}
            <span className="text-left">
              <span id="publish-cta-title" className="block font-body text-label-md">
                {publishedPlatform === platform
                  ? platform === 'facebook'
                    ? 'Queued for Meta Ads'
                    : 'Queued for Google Ads'
                  : publishCopy.title}
              </span>
              <span
                id="publish-cta-sub"
                className="block font-body text-label-sm text-light-on-primary/80"
              >
                {publishCopy.subtitle}
              </span>
            </span>
          </button>
        </div>
      </div>

      <p className="pt-4 border-t border-light-outline-variant font-body text-label-sm text-light-on-surface-variant text-center">
        Quick edit, visual editor, and publishing tools
      </p>
    </aside>
  );
}

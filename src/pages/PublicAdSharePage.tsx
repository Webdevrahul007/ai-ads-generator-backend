import { useEffect, useState } from 'react';
import { Link, useParams } from '@tanstack/react-router';
import { BadgeCheck, Link2Off } from 'lucide-react';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import {
  buildPublicShareUrl,
  DEFAULT_PUBLIC_SHARE_ID,
  formatAdCopyClipboardText,
  slugifyShareSegment,
} from '../utils';
import { PublicShareHeader } from './PublicAdShare/sections/PublicShareHeader';
import { PublicShareStage } from './PublicAdShare/sections/PublicShareStage';
import { PublicShareDetailsSidebar } from './PublicAdShare/sections/PublicShareDetailsSidebar';
import { PublicShareFooter } from './PublicAdShare/sections/PublicShareFooter';

interface PublicAdSharePageProps {
  fallbackId?: string;
}

export function PublicAdSharePage({ fallbackId }: PublicAdSharePageProps) {
  const params = useParams({ strict: false }) as { id?: string };
  const requestedId = params.id ?? fallbackId ?? DEFAULT_PUBLIC_SHARE_ID;

  const { getPublicShareById, showToast } = useAdCrexStore();
  const share = getPublicShareById(requestedId);

  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [topLinkCopied, setTopLinkCopied] = useState(false);
  const [inlineLinkCopied, setInlineLinkCopied] = useState(false);
  const [adTextCopied, setAdTextCopied] = useState(false);

  useEffect(() => {
    setIsPlaying(false);
    setPlaybackProgress(0);
    setTopLinkCopied(false);
    setInlineLinkCopied(false);
    setAdTextCopied(false);
  }, [requestedId]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = window.setInterval(() => {
      setPlaybackProgress((prev) => {
        if (prev >= 100) return 0;
        return Math.min(100, prev + 2.5);
      });
    }, 150);
    return () => window.clearInterval(interval);
  }, [isPlaying]);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://app.adcrex.com';
  const shareUrl = buildPublicShareUrl(origin, share?.id ?? requestedId);

  const copyToClipboard = (value: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(value).catch(() => {});
      }
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleCopyTopLink = () => {
    copyToClipboard(shareUrl);
    setTopLinkCopied(true);
    showToast('Public share link copied');
    window.setTimeout(() => setTopLinkCopied(false), 1800);
  };

  const handleCopyInlineLink = () => {
    copyToClipboard(shareUrl);
    setInlineLinkCopied(true);
    showToast('Public share link copied');
    window.setTimeout(() => setInlineLinkCopied(false), 1800);
  };

  const handleCopyAdText = () => {
    if (!share) return;
    copyToClipboard(
      formatAdCopyClipboardText({
        headline: share.headline,
        primaryText: share.primaryText,
        callToAction: share.callToAction,
      }),
    );
    setAdTextCopied(true);
    showToast('Ad copy & CTA copied');
    window.setTimeout(() => setAdTextCopied(false), 1800);
  };

  const handleDownloadAsset = () => {
    if (!share) return;
    const assetSrc = share.customSvgPreview || share.image;
    const ext = share.customSvgPreview ? 'svg' : 'jpg';
    const fileName = `${slugifyShareSegment(share.brand)}-${slugifyShareSegment(share.creativeTitle)}.${ext}`;

    try {
      const anchor = document.createElement('a');
      anchor.href = assetSrc;
      anchor.download = fileName;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch {
      // Fallback to toast notification if download blocked
    }

    const isVideoAsset = share.adType === 'video' || share.adType === 'ugc';
    showToast(
      `Downloading "${share.creativeTitle}" (${share.ratio}${
        isVideoAsset && share.duration ? ` · ${share.duration} MP4` : ' PNG'
      })`,
    );
  };

  if (!share) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface overflow-x-clip">
        <PublicShareHeader
          copied={topLinkCopied}
          onCopyLink={handleCopyTopLink}
          showCopyAction={false}
        />
        <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-12 py-14 flex items-center justify-center">
          <section className="max-w-lg w-full rounded-xl bg-light-surface-card border border-light-outline-variant p-6 sm:p-8 text-center flex flex-col items-center gap-4">
            <span className="w-12 h-12 rounded-full bg-light-surface-container flex items-center justify-center text-light-on-surface-variant">
              <Link2Off className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1.5">
              <h1 className="font-headline text-headline-md text-light-on-surface text-balance">
                Shared ad preview not found
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                No public preview matched <span className="font-medium text-light-on-surface">/share/{requestedId}</span>. Open the sample launch preview or create a new share link from Social Preview.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/share/$id"
                params={{ id: DEFAULT_PUBLIC_SHARE_ID }}
                className="inline-flex items-center justify-center rounded-full bg-light-primary text-light-on-primary px-5 py-2.5 min-h-[42px] font-body text-label-md whitespace-nowrap"
              >
                Open Sample Preview
              </Link>
              <Link
                to="/"
                className="inline-flex items-center justify-center rounded-full bg-light-surface border border-light-outline-variant text-light-on-surface px-5 py-2.5 min-h-[42px] font-body text-label-md hover:bg-light-surface-container transition-colors whitespace-nowrap"
              >
                Go to Studio
              </Link>
            </div>
          </section>
        </main>
        <PublicShareFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface overflow-x-clip">
      <PublicShareHeader copied={topLinkCopied} onCopyLink={handleCopyTopLink} />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-12 py-6 sm:py-8 flex flex-col gap-6 sm:gap-8">
        {/* Campaign Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex flex-col gap-2 min-w-0">
            <p className="font-body text-label-md text-light-on-surface-variant">
              Shared by {share.sharedBy} · Updated {share.updatedAt}
            </p>
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
              {share.campaignTitle}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-prose text-pretty">
              {share.description}
            </p>
          </div>

          <div className="flex items-center gap-2 text-light-on-surface-variant shrink-0">
            <BadgeCheck className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
            <span className="font-body text-label-md text-light-on-surface">Public Ad Preview</span>
          </div>
        </section>

        {/* Two-Column Viewer & Details Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <PublicShareStage
            share={share}
            isPlaying={isPlaying}
            playbackProgress={playbackProgress}
            onTogglePlay={() => setIsPlaying((prev) => !prev)}
          />

          <PublicShareDetailsSidebar
            share={share}
            shareUrl={shareUrl}
            adTextCopied={adTextCopied}
            inlineLinkCopied={inlineLinkCopied}
            onCopyAdText={handleCopyAdText}
            onCopyInlineLink={handleCopyInlineLink}
            onDownloadAsset={handleDownloadAsset}
          />
        </section>
      </main>

      <PublicShareFooter />
    </div>
  );
}

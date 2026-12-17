import { Link } from '@tanstack/react-router';
import { Check, Copy, Download } from 'lucide-react';
import type { PublicShareRecord } from '../../../types';

interface PublicShareDetailsSidebarProps {
  share: PublicShareRecord;
  shareUrl: string;
  adTextCopied: boolean;
  inlineLinkCopied: boolean;
  onCopyAdText: () => void;
  onCopyInlineLink: () => void;
  onDownloadAsset: () => void;
}

export function PublicShareDetailsSidebar({
  share,
  shareUrl,
  adTextCopied,
  inlineLinkCopied,
  onCopyAdText,
  onCopyInlineLink,
  onDownloadAsset,
}: PublicShareDetailsSidebarProps) {
  return (
    <aside className="lg:col-span-5 flex flex-col gap-5 min-w-0">
      {/* Ad Copy & CTA Card */}
      <div className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-headline text-headline-sm text-light-on-surface">Ad Copy &amp; CTA</h3>
          <button
            id="copy-ad-text-btn"
            type="button"
            onClick={onCopyAdText}
            className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container px-3.5 py-1.5 min-h-[36px] font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow dark:hover:text-[#131314] transition-colors whitespace-nowrap shrink-0"
          >
            {adTextCopied ? (
              <Check className="w-3.5 h-3.5 text-success shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span id="copy-ad-text-label">{adTextCopied ? 'Copied' : 'Copy Text'}</span>
          </button>
        </div>

        <div className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant">
          <div>
            <span className="block font-body text-label-sm text-light-on-surface-variant">
              Headline
            </span>
            <p
              id="copy-headline"
              className="mt-0.5 font-body text-label-lg text-light-on-surface text-pretty"
            >
              {share.headline}
            </p>
          </div>
          <div>
            <span className="block font-body text-label-sm text-light-on-surface-variant">
              Primary Text
            </span>
            <p
              id="copy-primary"
              className="mt-0.5 font-body text-body-sm text-light-on-surface-variant text-pretty"
            >
              {share.primaryText}
            </p>
          </div>
          <div>
            <span className="block font-body text-label-sm text-light-on-surface-variant">
              Call to Action
            </span>
            <p id="copy-cta" className="mt-0.5 font-body text-label-lg text-light-on-surface">
              {share.callToAction}
            </p>
          </div>
        </div>
      </div>

      {/* Campaign & Public Access Details */}
      <div className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4">
        <h3 className="font-headline text-headline-sm text-light-on-surface">Share Details</h3>

        <div className="grid grid-cols-2 gap-4 pt-2 border-t border-light-outline-variant">
          <div className="min-w-0">
            <span className="block font-body text-label-sm text-light-on-surface-variant">
              Brand Kit
            </span>
            <span className="block font-body text-label-md text-light-on-surface truncate">
              {share.brand}
            </span>
          </div>
          <div className="min-w-0">
            <span className="block font-body text-label-sm text-light-on-surface-variant">
              Access Level
            </span>
            <span className="block font-body text-label-md text-success">Public · No Login</span>
          </div>
          <div className="col-span-2 min-w-0">
            <span className="block font-body text-label-sm text-light-on-surface-variant">
              Recommended Placements
            </span>
            <span
              id="detail-placements"
              className="block font-body text-body-sm text-light-on-surface text-pretty"
            >
              {share.placements}
            </span>
          </div>
        </div>

        {/* Direct Share URL Box */}
        <div className="rounded-lg bg-light-surface border border-light-outline-variant px-3.5 py-2.5 flex items-center justify-between gap-2 min-w-0">
          <span
            id="share-url-text"
            className="font-body text-body-sm text-light-on-surface-variant truncate min-w-0"
          >
            {shareUrl}
          </span>
          <button
            id="inline-copy-link-btn"
            type="button"
            onClick={onCopyInlineLink}
            className="font-body text-label-sm text-light-on-surface underline hover:text-accent shrink-0 whitespace-nowrap"
          >
            {inlineLinkCopied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Guest Download & Export Actions */}
      <div className="rounded-xl bg-light-surface-container p-5 flex flex-col gap-3">
        <button
          id="download-asset-btn"
          type="button"
          onClick={onDownloadAsset}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-6 py-3.5 min-h-[44px] transition-transform duration-state-change hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span id="download-asset-label" className="font-body text-label-lg whitespace-nowrap">
            Download Current Ad
          </span>
        </button>

        <p className="font-body text-body-sm text-light-on-surface-variant text-center text-pretty">
          Want to customize or generate more variations?{' '}
          <Link to="/register" className="text-light-on-surface underline hover:text-accent">
            Start free in AdCrex
          </Link>
        </p>
      </div>
    </aside>
  );
}

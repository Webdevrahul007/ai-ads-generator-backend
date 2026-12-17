import { Link } from '@tanstack/react-router';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Film,
  Link2,
  Music2,
  PlayCircle,
  Send,
  Share,
  ThumbsUp,
} from 'lucide-react';
import { AdCrexLogo } from '../../../components/common';
import type { UgcPublishStatus } from '../../../types';
import { formatUgcPublishCtaTitle } from '../../../utils';

export interface LinkedPublishAccount {
  id: string;
  shortName: string;
  title: string;
  subtitle: string;
  badgeBgClass: string;
  icon: 'tiktok' | 'instagram' | 'youtube' | 'facebook';
}

interface UgcPublishSidebarProps {
  returnTo: string;
  ratio: string;
  duration: string;
  linkedAccounts: LinkedPublishAccount[];
  selectedAccountIds: string[];
  allSelected: boolean;
  publishStatus: UgcPublishStatus;
  publishedAccountNames: string[];
  latestShareId?: string | null;
  onToggleSelectAll: () => void;
  onToggleAccount: (accountId: string) => void;
  onShare: () => void;
  onDownload: () => void;
  onPublish: () => void;
}

function renderAccountIcon(icon: LinkedPublishAccount['icon']) {
  switch (icon) {
    case 'tiktok':
      return <Music2 className="w-4 h-4" aria-hidden="true" />;
    case 'instagram':
      return <Film className="w-4 h-4" aria-hidden="true" />;
    case 'youtube':
      return <PlayCircle className="w-4 h-4" aria-hidden="true" />;
    case 'facebook':
    default:
      return <ThumbsUp className="w-4 h-4" aria-hidden="true" />;
  }
}

export function UgcPublishSidebar({
  returnTo,
  ratio,
  duration,
  linkedAccounts,
  selectedAccountIds,
  allSelected,
  publishStatus,
  publishedAccountNames,
  latestShareId,
  onToggleSelectAll,
  onToggleAccount,
  onShare,
  onDownload,
  onPublish,
}: UgcPublishSidebarProps) {
  const selectedCount = selectedAccountIds.length;

  return (
    <aside className="lg:w-[348px] lg:shrink-0 bg-light-surface-card border-b lg:border-b-0 lg:border-r border-light-outline-variant p-5 flex flex-col justify-between gap-6 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto scrollbar-hidden">
      <div className="flex flex-col gap-5">
        {/* Top Bar: Logo + Back */}
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center shrink-0">
            <AdCrexLogo
              alt="AdCrex — Your Ultimate Ad Creation Hub"
              className="h-8 w-auto object-contain"
            />
          </Link>
          <Link
            id="ugc-preview-back-link"
            to={returnTo}
            className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container px-3 py-1.5 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow dark:hover:text-[#131314] transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back</span>
          </Link>
        </div>

        {/* AD CONTENT HEADER */}
        <div className="flex items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
          <div className="min-w-0">
            <span className="block font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              UGC Video Ad
            </span>
            <h1 className="font-headline text-body-lg font-medium text-light-on-surface truncate">
              Social Preview &amp; Post
            </h1>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-pastel-yellow dark:bg-[#FFE27A] dark:text-[#131314] px-3 py-1 font-body text-label-sm text-light-on-surface tabular-nums shrink-0">
            {ratio} · {duration}
          </span>
        </div>

        {/* LINKED ACCOUNTS MULTI-SELECT */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider whitespace-nowrap shrink-0">
              Accounts
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <span
                id="selected-accounts-badge"
                className="rounded-full bg-pastel-mint px-2.5 py-0.5 font-body text-label-sm text-success tabular-nums whitespace-nowrap"
              >
                {selectedCount} selected
              </span>
              <button
                id="toggle-select-all"
                type="button"
                onClick={onToggleSelectAll}
                className="font-body text-label-sm text-light-on-surface underline underline-offset-2 hover:text-accent transition-colors whitespace-nowrap"
              >
                {allSelected ? 'Clear All' : 'Select All'}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {linkedAccounts.map((account) => {
              const isSelected = selectedAccountIds.includes(account.id);
              return (
                <label
                  key={account.id}
                  data-testid={`ugc-account-card-${account.id}`}
                  className={`account-card cursor-pointer rounded-xl border p-3 flex items-center justify-between gap-3 transition-colors ${
                    isSelected
                      ? 'bg-pastel-yellow/35 dark:bg-pastel-yellow/15 border-light-primary'
                      : 'bg-light-surface border-light-outline-variant hover:border-light-primary'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-full border border-light-outline-variant flex items-center justify-center text-light-on-surface shrink-0 ${account.badgeBgClass}`}
                    >
                      {renderAccountIcon(account.icon)}
                    </span>
                    <div className="min-w-0">
                      <span className="block font-body text-label-md text-light-on-surface truncate">
                        {account.title}
                      </span>
                      <span className="block font-body text-label-sm text-light-on-surface-variant truncate">
                        {account.subtitle}
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleAccount(account.id)}
                    aria-label={`Select ${account.shortName}`}
                    className="account-checkbox h-5 w-5 rounded border-light-outline text-light-primary accent-light-primary focus:ring-light-primary shrink-0 cursor-pointer"
                  />
                </label>
              );
            })}
          </div>

          <Link
            to="/social-accounts"
            className="inline-flex items-center gap-1.5 font-body text-label-sm text-light-on-surface-variant hover:text-light-on-surface transition-colors self-start"
          >
            <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Manage or link more accounts</span>
          </Link>
        </div>

        {/* ACTIONS */}
        <div className="flex flex-col gap-2.5 pt-2 border-t border-light-outline-variant">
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
              data-testid="ugc-share-link-card"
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

        {/* PUBLISH CTA */}
        <div className="flex flex-col gap-2.5 pt-2 border-t border-light-outline-variant">
          <button
            id="publish-ugc-btn"
            type="button"
            disabled={selectedCount === 0 || publishStatus === 'posting'}
            onClick={onPublish}
            className={`w-full rounded-xl bg-light-primary text-light-on-primary px-4 py-3.5 flex items-center justify-center gap-2.5 transition-all duration-state-change ${
              selectedCount === 0
                ? 'opacity-50 cursor-not-allowed'
                : 'hover:-translate-y-0.5 cursor-pointer'
            }`}
          >
            {publishStatus === 'posted' ? (
              <CheckCircle2
                className="w-5 h-5 text-pastel-yellow dark:text-light-on-primary shrink-0"
                aria-hidden="true"
              />
            ) : (
              <Send className="w-5 h-5 shrink-0" aria-hidden="true" />
            )}
            <span className="text-left">
              <span id="publish-ugc-title" className="block font-body text-label-md">
                {formatUgcPublishCtaTitle(selectedCount, publishStatus)}
              </span>
              <span
                id="publish-ugc-sub"
                className="block font-body text-label-sm text-light-on-primary/80"
              >
                Publish {ratio} UGC video immediately
              </span>
            </span>
          </button>

          {publishStatus === 'posted' && publishedAccountNames.length > 0 && (
            <div
              id="publish-status-banner"
              role="status"
              className="rounded-xl bg-pastel-mint border border-success/30 px-3.5 py-2.5 flex items-center gap-2 font-body text-label-sm text-success"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span id="publish-status-text">Live on {publishedAccountNames.join(', ')}</span>
            </div>
          )}
        </div>
      </div>

      <p className="pt-4 border-t border-light-outline-variant font-body text-label-sm text-light-on-surface-variant text-center">
        Direct multi-account publishing for {ratio} UGC ads
      </p>
    </aside>
  );
}

import { Link } from '@tanstack/react-router';
import { Check, Globe, Link2 } from 'lucide-react';
import { AdCrexLogo } from '../../../components/common';

interface PublicShareHeaderProps {
  copied: boolean;
  onCopyLink: () => void;
  showCopyAction?: boolean;
}

export function PublicShareHeader({
  copied,
  onCopyLink,
  showCopyAction = true,
}: PublicShareHeaderProps) {
  return (
    <header className="border-b border-light-outline-variant bg-light-surface-card">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-12 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
          <Link to="/" className="flex items-center shrink-0">
            <AdCrexLogo
              alt="AdCrex — Your Ultimate Ad Creation Hub"
              className="h-7 sm:h-8 w-auto object-contain"
            />
          </Link>
          <span className="text-light-outline-variant hidden sm:inline" aria-hidden="true">
            /
          </span>
          <div className="inline-flex items-center gap-1.5 text-light-on-surface-variant min-w-0">
            <Globe className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
            <span className="font-body text-label-sm sm:text-label-md sm:whitespace-nowrap">
              Public Share View · No login required
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {showCopyAction && (
            <button
              id="top-copy-link-btn"
              type="button"
              onClick={onCopyLink}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-light-surface-card text-light-on-surface border border-light-outline-variant px-4 sm:px-5 py-2.5 min-h-[40px] transition-colors duration-state-change hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary whitespace-nowrap shrink-0"
            >
              {copied ? (
                <Check className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
              ) : (
                <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span id="top-copy-link-label" className="font-body text-label-md">
                {copied ? 'Link Copied' : 'Copy Share Link'}
              </span>
            </button>
          )}

          <Link
            to="/register"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-4 sm:px-5 py-2.5 min-h-[40px] transition-transform duration-state-change hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent whitespace-nowrap shrink-0"
          >
            <span className="font-body text-label-md">Create with AdCrex</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

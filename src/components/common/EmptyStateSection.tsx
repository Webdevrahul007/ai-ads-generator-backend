import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import {
  ArrowRight,
  ChevronRight,
  Clapperboard,
  FileText,
  Image as ImageIcon,
  Link2,
  Sparkles,
} from 'lucide-react';
import {
  DEFAULT_EMPTY_STATE_SHORTCUTS,
  type EmptyStateShortcutConfig,
  type EmptyStateShortcutKey,
} from '../../utils';

export interface EmptyStateAction {
  label: string;
  to?: string;
  onClick?: () => void;
  icon?: ReactNode;
}

export interface EmptyStateSectionProps {
  title: string;
  description: string;
  icon?: ReactNode;
  primaryAction: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
  showShortcuts?: boolean;
  shortcuts?: readonly EmptyStateShortcutConfig[];
  compact?: boolean;
  ariaLabel?: string;
  testId?: string;
}

function ShortcutGlyph({ shortcutKey }: { shortcutKey: EmptyStateShortcutKey }) {
  switch (shortcutKey) {
    case 'ugc':
      return <Clapperboard className="w-[18px] h-[18px]" aria-hidden="true" />;
    case 'image':
      return <ImageIcon className="w-[18px] h-[18px]" aria-hidden="true" />;
    case 'seo':
      return <FileText className="w-[18px] h-[18px]" aria-hidden="true" />;
  }
}

function shortcutToneClass(tone: EmptyStateShortcutConfig['tone']): string {
  switch (tone) {
    case 'pink':
      return 'bg-pastel-pink text-light-on-surface dark:bg-[#FFD0E4] dark:text-[#131314]';
    case 'blue':
      return 'bg-pastel-blue text-light-on-surface dark:bg-[#CFE3FF] dark:text-[#131314]';
    case 'mint':
      return 'bg-pastel-mint text-success dark:bg-[#CDEFD9] dark:text-[#1F6B3F]';
  }
}

export function EmptyStateSection({
  title,
  description,
  icon,
  primaryAction,
  secondaryAction,
  showShortcuts = true,
  shortcuts = DEFAULT_EMPTY_STATE_SHORTCUTS,
  compact = false,
  ariaLabel = 'Empty state',
  testId = 'empty-state-section',
}: EmptyStateSectionProps) {
  const primaryClasses =
    'inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-6 py-3 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5';

  const secondaryClasses =
    'inline-flex items-center justify-center gap-2 rounded-full bg-light-surface-container px-5 py-3 font-body text-label-md text-light-on-surface hover:bg-pastel-yellow dark:hover:bg-[#FFE27A] dark:hover:text-[#131314] transition-colors';

  const primaryIcon = primaryAction.icon ?? (
    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
  );
  const secondaryIcon = secondaryAction?.icon ?? (
    <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
  );

  return (
    <div data-testid={testId} className="flex-1 flex flex-col gap-6">
      {/* Centered Empty State Card */}
      <section
        aria-label={ariaLabel}
        className={`flex-1 flex items-center justify-center ${
          compact ? 'py-4 sm:py-6' : 'py-8 sm:py-12'
        }`}
      >
        <div
          className={`w-full max-w-[640px] rounded-xl bg-light-surface-card border border-dashed border-light-outline ${
            compact ? 'p-6 sm:p-8 gap-4' : 'p-8 sm:p-12 gap-5'
          } flex flex-col items-center text-center`}
        >
          <div
            className={`${
              compact ? 'w-14 h-14' : 'w-16 h-16'
            } rounded-full bg-pastel-yellow border border-light-primary flex items-center justify-center text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314] shrink-0`}
          >
            {icon ?? <Sparkles className={compact ? 'w-6 h-6' : 'w-7 h-7'} aria-hidden="true" />}
          </div>

          <div className="flex flex-col gap-2 max-w-[440px]">
            <h2
              className={`font-headline ${
                compact ? 'text-headline-sm' : 'text-headline-md'
              } text-light-on-surface text-balance`}
            >
              {title}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              {description}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {primaryAction.to ? (
              <Link to={primaryAction.to} className={primaryClasses}>
                <span>{primaryAction.label}</span>
                {primaryIcon}
              </Link>
            ) : (
              <button type="button" onClick={primaryAction.onClick} className={primaryClasses}>
                <span>{primaryAction.label}</span>
                {primaryIcon}
              </button>
            )}

            {secondaryAction &&
              (secondaryAction.to ? (
                <Link to={secondaryAction.to} className={secondaryClasses}>
                  {secondaryIcon}
                  <span>{secondaryAction.label}</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={secondaryAction.onClick}
                  className={secondaryClasses}
                >
                  {secondaryIcon}
                  <span>{secondaryAction.label}</span>
                </button>
              ))}
          </div>
        </div>
      </section>

      {/* Quick-Start Shortcuts */}
      {showShortcuts && shortcuts.length > 0 && (
        <section
          aria-label="Quick start workflows"
          className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch"
        >
          {shortcuts.map((shortcut) => (
            <Link
              key={shortcut.key}
              to={shortcut.to}
              className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 flex items-center justify-between gap-4 hover:border-light-primary transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${shortcutToneClass(
                    shortcut.tone,
                  )}`}
                >
                  <ShortcutGlyph shortcutKey={shortcut.key} />
                </span>
                <div className="min-w-0">
                  <div className="font-headline text-label-lg text-light-on-surface truncate">
                    {shortcut.title}
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant truncate">
                    {shortcut.subtitle}
                  </div>
                </div>
              </div>
              <ChevronRight
                className="w-5 h-5 text-light-on-surface-variant shrink-0"
                aria-hidden="true"
              />
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}

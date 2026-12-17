interface MobileDeckStatusBarProps {
  badgeLabel: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function MobileDeckStatusBar({
  badgeLabel,
  actionLabel,
  onAction,
}: MobileDeckStatusBarProps) {
  return (
    <div className="md:hidden flex items-center justify-between gap-2 pb-2.5">
      <div className="inline-flex items-center gap-2 rounded-full bg-light-surface-card border border-light-outline-variant px-3 py-1 min-w-0">
        <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
        <span className="font-body text-label-sm text-light-on-surface truncate tabular-nums">
          {badgeLabel}
        </span>
      </div>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="font-body text-label-sm text-light-on-surface underline underline-offset-2 shrink-0 hover:text-accent transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

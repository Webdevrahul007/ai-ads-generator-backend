export interface TopLoadingProgressBarProps {
  active: boolean;
  progress?: number;
  label?: string | null;
}

function getProgressWidthClass(progress: number): string {
  if (progress >= 95) return 'w-full';
  if (progress >= 82) return 'w-11/12';
  if (progress >= 60) return 'w-2/3';
  if (progress >= 40) return 'w-1/2';
  return 'w-1/4';
}

export function TopLoadingProgressBar({
  active,
  progress = 68,
  label,
}: TopLoadingProgressBarProps) {
  if (!active) return null;

  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const widthClass = getProgressWidthClass(clamped);

  return (
    <div
      id="global-top-progressbar"
      className="fixed top-0 left-0 right-0 z-[90] h-0.5 bg-light-surface-container pointer-events-none"
      role="progressbar"
      aria-label={label || 'Page loading progress'}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full ${widthClass} bg-accent transition-[width] duration-300 ease-out`}
      />
    </div>
  );
}

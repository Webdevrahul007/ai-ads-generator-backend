export type GlobalLoadingMode = 'bar' | 'skeleton';

export interface GlobalLoadingTask {
  id: string;
  mode: GlobalLoadingMode;
  label: string | null;
  startedAt: number;
}

export interface GlobalLoadingSnapshot {
  active: boolean;
  showSkeleton: boolean;
  label: string | null;
  progress: number;
  activeTaskCount: number;
}

export function clampLoadingProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function addLoadingTask(
  tasks: readonly GlobalLoadingTask[],
  task: GlobalLoadingTask,
): GlobalLoadingTask[] {
  const withoutDuplicate = tasks.filter((existing) => existing.id !== task.id);
  return [...withoutDuplicate, task];
}

export function removeLoadingTask(
  tasks: readonly GlobalLoadingTask[],
  taskId: string,
): GlobalLoadingTask[] {
  return tasks.filter((task) => task.id !== taskId);
}

export function hasSkeletonTask(tasks: readonly GlobalLoadingTask[]): boolean {
  return tasks.some((task) => task.mode === 'skeleton');
}

export function getLatestLoadingLabel(tasks: readonly GlobalLoadingTask[]): string | null {
  for (let i = tasks.length - 1; i >= 0; i -= 1) {
    if (tasks[i].label) return tasks[i].label;
  }
  return null;
}

export function resolveGlobalLoadingSnapshot(input: {
  tasks: readonly GlobalLoadingTask[];
  routerPending: boolean;
  routeTransitionActive: boolean;
  forcePreviewLoading: boolean;
  progressOverride?: number;
}): GlobalLoadingSnapshot {
  const hasTasks = input.tasks.length > 0;
  const active =
    hasTasks ||
    input.routerPending ||
    input.routeTransitionActive ||
    input.forcePreviewLoading;

  const showSkeleton =
    hasSkeletonTask(input.tasks) ||
    input.routerPending ||
    input.forcePreviewLoading;

  const label =
    getLatestLoadingLabel(input.tasks) ??
    (showSkeleton ? 'Syncing workspace data…' : input.routeTransitionActive ? 'Loading view…' : null);

  let progress = 0;
  if (active) {
    if (typeof input.progressOverride === 'number') {
      progress = clampLoadingProgress(input.progressOverride);
    } else if (input.forcePreviewLoading) {
      progress = 68;
    } else if (showSkeleton) {
      progress = 68;
    } else {
      progress = 72;
    }
  }

  return {
    active,
    showSkeleton,
    label,
    progress,
    activeTaskCount: input.tasks.length,
  };
}

export function hasLoadingQueryFlag(searchStr: string): boolean {
  if (!searchStr) return false;
  const normalized = searchStr.startsWith('?') ? searchStr.slice(1) : searchStr;
  const params = new URLSearchParams(normalized);
  return params.get('loading') === '1' || params.get('loading') === 'true';
}

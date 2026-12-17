import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addLoadingTask,
  clampLoadingProgress,
  getLatestLoadingLabel,
  hasLoadingQueryFlag,
  hasSkeletonTask,
  removeLoadingTask,
  resolveGlobalLoadingSnapshot,
  type GlobalLoadingTask,
} from './globalLoading';

test('clampLoadingProgress bounds values safely between 0 and 100', () => {
  assert.equal(clampLoadingProgress(-12), 0);
  assert.equal(clampLoadingProgress(68.4), 68);
  assert.equal(clampLoadingProgress(145), 100);
  assert.equal(clampLoadingProgress(Number.NaN), 0);
});

test('addLoadingTask and removeLoadingTask maintain reference-counted concurrent tasks', () => {
  const t1: GlobalLoadingTask = { id: 'req-1', mode: 'bar', label: 'Syncing ads', startedAt: 100 };
  const t2: GlobalLoadingTask = { id: 'req-2', mode: 'skeleton', label: 'Importing kit', startedAt: 200 };

  let tasks = addLoadingTask([], t1);
  tasks = addLoadingTask(tasks, t2);
  assert.equal(tasks.length, 2);
  assert.equal(hasSkeletonTask(tasks), true);
  assert.equal(getLatestLoadingLabel(tasks), 'Importing kit');

  // Re-adding same id replaces instead of duplicating
  tasks = addLoadingTask(tasks, { ...t1, label: 'Updated label' });
  assert.equal(tasks.length, 2);

  tasks = removeLoadingTask(tasks, 'req-2');
  assert.equal(tasks.length, 1);
  assert.equal(hasSkeletonTask(tasks), false);
  assert.equal(getLatestLoadingLabel(tasks), 'Updated label');

  tasks = removeLoadingTask(tasks, 'req-1');
  assert.equal(tasks.length, 0);
});

test('resolveGlobalLoadingSnapshot distinguishes bar-only API tasks from skeleton page/API hydration', () => {
  const idle = resolveGlobalLoadingSnapshot({
    tasks: [],
    routerPending: false,
    routeTransitionActive: false,
    forcePreviewLoading: false,
  });
  assert.deepEqual(idle, {
    active: false,
    showSkeleton: false,
    label: null,
    progress: 0,
    activeTaskCount: 0,
  });

  const barOnly = resolveGlobalLoadingSnapshot({
    tasks: [{ id: 'bg-1', mode: 'bar', label: 'Saving settings…', startedAt: 1 }],
    routerPending: false,
    routeTransitionActive: false,
    forcePreviewLoading: false,
  });
  assert.equal(barOnly.active, true);
  assert.equal(barOnly.showSkeleton, false);
  assert.equal(barOnly.label, 'Saving settings…');
  assert.equal(barOnly.progress, 72);

  const skeletonApi = resolveGlobalLoadingSnapshot({
    tasks: [{ id: 'api-1', mode: 'skeleton', label: 'Syncing Shopify…', startedAt: 2 }],
    routerPending: false,
    routeTransitionActive: false,
    forcePreviewLoading: false,
  });
  assert.equal(skeletonApi.active, true);
  assert.equal(skeletonApi.showSkeleton, true);
  assert.equal(skeletonApi.progress, 68);

  const previewForced = resolveGlobalLoadingSnapshot({
    tasks: [],
    routerPending: false,
    routeTransitionActive: false,
    forcePreviewLoading: true,
  });
  assert.equal(previewForced.active, true);
  assert.equal(previewForced.showSkeleton, true);
  assert.equal(previewForced.progress, 68);
});

test('hasLoadingQueryFlag detects ?loading=1 or ?loading=true safely', () => {
  assert.equal(hasLoadingQueryFlag('?loading=1'), true);
  assert.equal(hasLoadingQueryFlag('?foo=bar&loading=true'), true);
  assert.equal(hasLoadingQueryFlag('?loading=0'), false);
  assert.equal(hasLoadingQueryFlag(''), false);
});

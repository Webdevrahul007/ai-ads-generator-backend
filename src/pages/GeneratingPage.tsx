import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { AdReadyToPublishDialog } from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import {
  buildAdReadyDialogViewModel,
  formatGenerationQueueMeta,
  getGenerationAdTypeLabel,
  getGenerationProgressSnapshot,
  getGenerationReturnRoute,
  getMediaAspectClass,
} from '../utils';
import { GeneratingProgressCard } from './Generating/sections/GeneratingProgressCard';
import { GeneratingQueueGrid } from './Generating/sections/GeneratingQueueGrid';

const PROGRESS_MILESTONES = [22, 46, 72, 91, 100] as const;
const STEP_INTERVAL_MS = 550;

function hasInstantCompleteQuery(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('complete') === '1';
}

export function GeneratingPage() {
  const navigate = useNavigate();
  const {
    activeGenerationJob,
    socialAccounts,
    addToLibrary,
    isSavedInLibrary,
    openSocialPreview,
    openUgcSocialPreview,
    openImageEditor,
    editVideoDeckItemInStudio,
    setUgcAdsPreferredView,
    setVideoPreview,
    showToast,
  } = useAdCrexStore();

  const [notifyEnabled, setNotifyEnabled] = useState(true);
  const [progressPercent, setProgressPercent] = useState<number>(() =>
    hasInstantCompleteQuery() ? 100 : PROGRESS_MILESTONES[0],
  );
  const [readyDialogOpen, setReadyDialogOpen] = useState<boolean>(() => hasInstantCompleteQuery());
  const openedForJobRef = useRef<number | null>(
    hasInstantCompleteQuery() ? activeGenerationJob.startedAt : null,
  );

  // Advance the generation pipeline smoothly to 100% and automatically show the ready dialog on completion
  useEffect(() => {
    if (hasInstantCompleteQuery()) {
      setProgressPercent(100);
      if (openedForJobRef.current !== activeGenerationJob.startedAt) {
        openedForJobRef.current = activeGenerationJob.startedAt;
        setReadyDialogOpen(true);
      }
      return;
    }

    setProgressPercent(PROGRESS_MILESTONES[0]);
    setReadyDialogOpen(false);
    openedForJobRef.current = null;

    let stepIndex = 0;
    const timer = window.setInterval(() => {
      stepIndex += 1;
      const nextPercent = PROGRESS_MILESTONES[Math.min(stepIndex, PROGRESS_MILESTONES.length - 1)];
      setProgressPercent(nextPercent);

      if (nextPercent >= 100) {
        window.clearInterval(timer);
        if (openedForJobRef.current !== activeGenerationJob.startedAt) {
          openedForJobRef.current = activeGenerationJob.startedAt;
          setReadyDialogOpen(true);
        }
      }
    }, STEP_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [activeGenerationJob.startedAt]);

  const progress = useMemo(
    () =>
      getGenerationProgressSnapshot(
        progressPercent,
        activeGenerationJob.source,
        activeGenerationJob.variations,
      ),
    [progressPercent, activeGenerationJob.source, activeGenerationJob.variations],
  );

  const readyDialogViewModel = useMemo(
    () => buildAdReadyDialogViewModel(activeGenerationJob, socialAccounts),
    [activeGenerationJob, socialAccounts],
  );

  const isSaved = isSavedInLibrary(readyDialogViewModel.creativeId);
  const adTypeLabel = getGenerationAdTypeLabel(activeGenerationJob.source);
  const returnRoute = getGenerationReturnRoute(activeGenerationJob.source);
  const queueAspectClass = getMediaAspectClass(activeGenerationJob.ratio);
  const queueMeta = formatGenerationQueueMeta(
    progress.readyCount,
    4,
    activeGenerationJob.ratio,
    activeGenerationJob.duration,
  );

  const cardSubtitles: readonly [string, string, string, string] =
    activeGenerationJob.source === 'image'
      ? [
          'Composing primary hero frame',
          'Balancing typography & brand colors',
          'Composing product focal framing',
          'Applying brand kit safe zones',
        ]
      : activeGenerationJob.source === 'ugc'
        ? [
            'Rendering creator opening hook',
            'Syncing voiceover & eye contact',
            'Formatting social hook captions',
            'Polishing CTA closer take',
          ]
        : [
            'Rendering opening hook cut',
            'Applying motion & captions',
            'Generating POV frames',
            'Mastering 1080p social export',
          ];

  const openReadyClip = (variationTitle: string, index: number) => {
    setVideoPreview({
      id: `gen-${activeGenerationJob.source}-${activeGenerationJob.startedAt}-${index}`,
      title: variationTitle,
      brand: activeGenerationJob.brand,
      image: activeGenerationJob.previewImage,
      ratio: activeGenerationJob.ratio,
      duration: activeGenerationJob.duration ?? 'Static',
      captionPreview: activeGenerationJob.prompt,
    });
  };

  const handleToggleNotify = () => {
    const next = !notifyEnabled;
    setNotifyEnabled(next);
    showToast(
      next
        ? 'We will alert you as soon as all 4 variations finish'
        : 'Completion notifications paused',
    );
  };

  const handleManageAccounts = () => {
    setReadyDialogOpen(false);
    navigate({ to: '/social-accounts' });
  };

  const handleEditCreative = () => {
    setReadyDialogOpen(false);
    if (activeGenerationJob.source === 'image') {
      openImageEditor(readyDialogViewModel.imageEditorSeed);
      navigate({ to: '/image-ad-editor' });
      return;
    }
    if (activeGenerationJob.source === 'ugc') {
      setUgcAdsPreferredView('studio');
      navigate({ to: '/ugc-ads' });
      return;
    }
    editVideoDeckItemInStudio(readyDialogViewModel.videoDeckItem);
    navigate({ to: '/ai-video-ads' });
  };

  const handleSaveToLibrary = () => {
    addToLibrary(readyDialogViewModel.libraryItem);
    showToast(`Saved "${readyDialogViewModel.creativeTitle}" to My Library`);
    setReadyDialogOpen(false);
    navigate({ to: '/library' });
  };

  const handleReviewAndPublish = () => {
    setReadyDialogOpen(false);
    if (activeGenerationJob.source === 'ugc') {
      openUgcSocialPreview(readyDialogViewModel.ugcSocialPreviewItem);
      navigate({ to: '/ugc-social-preview' });
      return;
    }
    openSocialPreview(readyDialogViewModel.socialPreviewItem);
    navigate({ to: '/social-preview' });
  };

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1280px] w-full mx-auto flex flex-col gap-6">
      <GeneratingProgressCard
        job={activeGenerationJob}
        adTypeLabel={adTypeLabel}
        returnRoute={returnRoute}
        progress={progress}
        notifyEnabled={notifyEnabled}
        onToggleNotify={handleToggleNotify}
        onOpenReadyDialog={() => setReadyDialogOpen(true)}
      />

      <GeneratingQueueGrid
        job={activeGenerationJob}
        queueMeta={queueMeta}
        queueAspectClass={queueAspectClass}
        cardSubtitles={cardSubtitles}
        variationCards={progress.variationCards}
        onOpenReadyClip={openReadyClip}
      />

      <AdReadyToPublishDialog
        open={readyDialogOpen}
        viewModel={readyDialogViewModel}
        isSaved={isSaved}
        onClose={() => setReadyDialogOpen(false)}
        onManageAccounts={handleManageAccounts}
        onEditCreative={handleEditCreative}
        onSaveToLibrary={handleSaveToLibrary}
        onReviewAndPublish={handleReviewAndPublish}
      />
    </main>
  );
}

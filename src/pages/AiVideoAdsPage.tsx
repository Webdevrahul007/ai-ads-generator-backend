import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { INITIAL_VIDEO_DRAFTS, VIDEO_PROMPT_STARTERS } from '../assets/catalog';
import type { DeckDropdownOption } from '../components/common';
import { VideoAdsFullScreenDeck } from '../components/VideoAdsFullScreenDeck';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import { enhanceVideoPrompt, toShortVideoDuration } from '../utils';
import { VideoStudioComposer } from './AiVideoAds/sections/VideoStudioComposer';
import { VideoDraftsGrid } from './AiVideoAds/sections/VideoDraftsGrid';

export function AiVideoAdsPage() {
  const navigate = useNavigate();
  const {
    brandKits,
    toggleSaveToLibrary,
    isSavedInLibrary,
    startGenerationJob,
    openSocialPreview,
    hasGeneratedVideoAds,
    resolvedVideoAdsView,
    setVideoAdsPreferredView,
    editingVideoDeckItem,
    clearEditingVideoDeckItem,
    showToast,
  } = useAdCrexStore();
  const brandNames = brandKits.map((b) => b.name);

  const [prompt, setPrompt] = useState<string>(VIDEO_PROMPT_STARTERS[0].sample);
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState('Text to Video');
  const [ratio, setRatio] = useState('9:16');
  const [duration, setDuration] = useState('15s');
  const [selectedBrand, setSelectedBrand] = useState<string>(brandNames[0] ?? 'Velo Nord');
  const [model, setModel] = useState('Veo');
  const [unmutedDraftId, setUnmutedDraftId] = useState<string | null>(null);
  const [attachedClip, setAttachedClip] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!editingVideoDeckItem) return;
    setPrompt(editingVideoDeckItem.prompt);
    if (brandNames.includes(editingVideoDeckItem.brand)) {
      setSelectedBrand(editingVideoDeckItem.brand);
    }
    setRatio(editingVideoDeckItem.ratio);
    setDuration(toShortVideoDuration(editingVideoDeckItem.duration));
    clearEditingVideoDeckItem();
  }, [editingVideoDeckItem, brandNames, clearEditingVideoDeckItem]);

  if (resolvedVideoAdsView === 'deck') {
    return <VideoAdsFullScreenDeck />;
  }

  const currentBrand = brandNames.includes(selectedBrand)
    ? selectedBrand
    : (brandNames[0] ?? 'Velo Nord');

  const brandOptions: DeckDropdownOption[] = brandKits.map((kit) => ({
    value: kit.name,
    label: kit.name,
    hint: kit.industry,
  }));

  const handleGenerate = () => {
    startGenerationJob({
      source: 'video',
      brand: currentBrand,
      ratio,
      duration,
      modelOrVoice: `${model} model`,
      modeLabel: `${duration} ${mode} cut`,
      prompt: prompt.trim() || VIDEO_PROMPT_STARTERS[0].sample,
      previewImage: INITIAL_VIDEO_DRAFTS[0].image,
      variations: [
        INITIAL_VIDEO_DRAFTS[0].title,
        INITIAL_VIDEO_DRAFTS[1].title,
        INITIAL_VIDEO_DRAFTS[2].title,
        INITIAL_VIDEO_DRAFTS[3].title,
      ],
    });
    showToast(`Started rendering 4 video ads (${ratio} · ${duration} · ${currentBrand})`);
    navigate({ to: '/generating' });
  };

  return (
    <main
      id="ai-video-deck"
      className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto flex flex-col gap-7"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            AI Video Ads
          </h1>
          <p className="mt-1 font-body text-body-md text-light-on-surface-variant text-pretty">
            Describe a scene, paste a hook script, or attach a product clip—AdCrex renders
            ready-to-launch video ads.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {hasGeneratedVideoAds && (
            <button
              id="video-studio-view-deck-btn"
              type="button"
              onClick={() => setVideoAdsPreferredView('deck')}
              className="btn-secondary-pill px-4 py-2 text-label-md"
            >
              View Full Deck
            </button>
          )}
          <span
            id="video-deck-status"
            className="inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-full bg-pastel-mint px-4 py-2 font-body text-label-md text-success"
          >
            <span className="w-2 h-2 rounded-full bg-success" />
            <span>Video AI Deck Ready</span>
          </span>
        </div>
      </div>

      <VideoStudioComposer
        prompt={prompt}
        expanded={expanded}
        mode={mode}
        ratio={ratio}
        duration={duration}
        currentBrand={currentBrand}
        brandOptions={brandOptions}
        model={model}
        attachedClip={attachedClip}
        fileInputRef={fileInputRef}
        onPromptChange={setPrompt}
        onToggleExpand={() => setExpanded((e) => !e)}
        onEnhancePrompt={() => setPrompt((prev) => enhanceVideoPrompt(prev))}
        onAttachFile={(file) => {
          if (file) {
            setAttachedClip(file.name);
            showToast(`Attached reference media: ${file.name}`);
          }
        }}
        onRemoveAttachedClip={() => setAttachedClip(null)}
        onModeChange={setMode}
        onRatioChange={setRatio}
        onDurationChange={setDuration}
        onBrandChange={setSelectedBrand}
        onModelChange={setModel}
        onGenerate={handleGenerate}
      />

      <VideoDraftsGrid
        ratio={ratio}
        duration={duration}
        currentBrand={currentBrand}
        prompt={prompt}
        unmutedDraftId={unmutedDraftId}
        isSavedInLibrary={isSavedInLibrary}
        onToggleMute={(id) => setUnmutedDraftId((prev) => (prev === id ? null : id))}
        onOpenPreview={(draft, itemId) => {
          openSocialPreview({
            id: itemId,
            adType: 'video',
            title: draft.title,
            brand: currentBrand,
            image: draft.image,
            ratio,
            duration,
            primaryCopy: draft.captionPreview || prompt.trim(),
            bannerHeadline: draft.title,
            returnTo: '/ai-video-ads',
          });
          navigate({ to: '/social-preview' });
        }}
        onToggleSave={(creative) => {
          const savedNow = toggleSaveToLibrary(creative);
          showToast(
            savedNow
              ? `Saved "${creative.title}" to My Library`
              : `Removed "${creative.title}" from My Library`,
          );
        }}
        onExport={(title) => showToast(`Exporting "${title}" (${ratio} · ${duration} MP4)`)}
      />
    </main>
  );
}

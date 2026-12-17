import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { IMAGE_PROMPT_STARTERS, INITIAL_IMAGE_VARIATIONS } from '../assets/catalog';
import type { DeckDropdownOption } from '../components/common';
import { ImageAdsFullScreenDeck } from '../components/ImageAdsFullScreenDeck';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import { enhanceImagePrompt } from '../utils';
import { ImageStudioComposer } from './AiImageAds/sections/ImageStudioComposer';
import { ImageVariationsGrid } from './AiImageAds/sections/ImageVariationsGrid';

export function AiImageAdsPage() {
  const navigate = useNavigate();
  const {
    brandKits,
    toggleSaveToLibrary,
    isSavedInLibrary,
    startGenerationJob,
    openSocialPreview,
    openImageEditor,
    hasGeneratedImageAds,
    resolvedImageAdsView,
    setImageAdsPreferredView,
    editingImageDeckItem,
    clearEditingImageDeckItem,
    showToast,
  } = useAdCrexStore();
  const brandNames = brandKits.map((b) => b.name);

  const [prompt, setPrompt] = useState<string>(IMAGE_PROMPT_STARTERS[0].sample);
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState('Image · Text to Image');
  const [ratio, setRatio] = useState('1:1');
  const [selectedBrand, setSelectedBrand] = useState<string>(brandNames[0] ?? 'Velo Nord');
  const [model, setModel] = useState('Gemini');
  const [attachedFile, setAttachedFile] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!editingImageDeckItem) return;
    setPrompt(editingImageDeckItem.prompt);
    if (brandNames.includes(editingImageDeckItem.brand)) {
      setSelectedBrand(editingImageDeckItem.brand);
    }
    setRatio(editingImageDeckItem.ratio);
    if (editingImageDeckItem.model === 'Gemini' || editingImageDeckItem.model === 'Gemini Pro') {
      setModel(editingImageDeckItem.model);
    }
    clearEditingImageDeckItem();
  }, [editingImageDeckItem, brandNames, clearEditingImageDeckItem]);

  if (resolvedImageAdsView === 'deck') {
    return <ImageAdsFullScreenDeck />;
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
      source: 'image',
      brand: currentBrand,
      ratio,
      modelOrVoice: `${model} model`,
      modeLabel: mode,
      prompt: prompt.trim() || IMAGE_PROMPT_STARTERS[0].sample,
      previewImage: INITIAL_IMAGE_VARIATIONS[0].image,
      variations: [
        INITIAL_IMAGE_VARIATIONS[0].title,
        INITIAL_IMAGE_VARIATIONS[1].title,
        INITIAL_IMAGE_VARIATIONS[2].title,
        INITIAL_IMAGE_VARIATIONS[3].title,
      ],
    });
    showToast(`Started rendering 4 image ads (${ratio} · ${currentBrand})`);
    navigate({ to: '/generating' });
  };

  return (
    <main
      id="ai-image-deck"
      className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto flex flex-col gap-7"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            AI Image Ads
          </h1>
          <p className="mt-1 font-body text-body-md text-light-on-surface-variant text-pretty">
            Describe your ad concept or attach a product photo—AdCrex generates export-ready static
            creatives.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {hasGeneratedImageAds && (
            <button
              id="image-studio-view-deck-btn"
              type="button"
              onClick={() => setImageAdsPreferredView('deck')}
              className="btn-secondary-pill px-4 py-2 text-label-md"
            >
              View Full Deck
            </button>
          )}
          <span
            id="deck-status"
            className="inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-full bg-pastel-mint px-4 py-2 font-body text-label-md text-success"
          >
            <span className="w-2 h-2 rounded-full bg-success" />
            <span>AI Deck Ready</span>
          </span>
        </div>
      </div>

      <ImageStudioComposer
        prompt={prompt}
        expanded={expanded}
        mode={mode}
        ratio={ratio}
        currentBrand={currentBrand}
        brandOptions={brandOptions}
        model={model}
        attachedFile={attachedFile}
        fileInputRef={fileInputRef}
        onPromptChange={setPrompt}
        onToggleExpand={() => setExpanded((e) => !e)}
        onEnhancePrompt={() => setPrompt((prev) => enhanceImagePrompt(prev))}
        onAttachFile={(file) => {
          if (file) {
            setAttachedFile(file.name);
            showToast(`Attached reference image: ${file.name}`);
          }
        }}
        onRemoveAttachedFile={() => setAttachedFile(null)}
        onModeChange={setMode}
        onRatioChange={setRatio}
        onBrandChange={setSelectedBrand}
        onModelChange={setModel}
        onGenerate={handleGenerate}
      />

      <ImageVariationsGrid
        ratio={ratio}
        currentBrand={currentBrand}
        prompt={prompt}
        isSavedInLibrary={isSavedInLibrary}
        onOpenPreview={(variation, idx, itemId) => {
          const isDefaultPrompt = prompt.trim() === IMAGE_PROMPT_STARTERS[0].sample;
          const adCopy =
            isDefaultPrompt || !prompt.trim()
              ? currentBrand === 'Velo Nord'
                ? 'Glide past morning gridlock on our 24-lb commuter e-bike. 48-mile range, 1-hand train fold, and zero sweat—built for real city streets.'
                : `Meet ${currentBrand}'s newest drop—crafted for everyday rituals with bold studio finish and fast city delivery.`
              : prompt.trim();
          openSocialPreview({
            id: itemId,
            adType: 'image',
            title: variation.title,
            brand: currentBrand,
            image: variation.image,
            ratio,
            primaryCopy: adCopy,
            bannerHeadline:
              idx === 0 && currentBrand === 'Velo Nord'
                ? '48-Mile Range. 24-lb Frame.'
                : variation.title,
            returnTo: '/ai-image-ads',
          });
          navigate({ to: '/social-preview' });
        }}
        onOpenEditor={(variation, idx, itemId) => {
          openImageEditor({
            id: itemId,
            title: variation.title,
            brand: currentBrand,
            image: variation.image,
            ratio,
            headline:
              idx === 0 && currentBrand === 'Velo Nord'
                ? '48-Mile Range. 24-lb Frame.'
                : variation.title,
            primaryCopy: prompt.trim() || IMAGE_PROMPT_STARTERS[0].sample,
            returnTo: '/ai-image-ads',
          });
          navigate({ to: '/image-ad-editor' });
        }}
        onToggleSave={(creative) => {
          const savedNow = toggleSaveToLibrary(creative);
          showToast(
            savedNow
              ? `Saved "${creative.title}" to My Library`
              : `Removed "${creative.title}" from My Library`,
          );
        }}
      />
    </main>
  );
}

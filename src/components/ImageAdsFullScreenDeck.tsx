import { useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Image as ImageIcon } from 'lucide-react';
import type { ImageDeckAdItem } from '../assets/catalog';
import { EmptyStateSection, MobileDeckStatusBar, type DeckDropdownOption } from './common';
import { ImageDeckCard } from './decks/image/ImageDeckCard';
import { ImageDeckComposerDock } from './decks/image/ImageDeckComposerDock';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import {
  enhanceImagePrompt,
  formatEmptyCountLabel,
  formatMobileDeckCountLabel,
  PAGE_EMPTY_STATE_PRESETS,
} from '../utils';

export function ImageAdsFullScreenDeck() {
  const navigate = useNavigate();
  const {
    brandKits,
    sidebarCollapsed,
    generatedImageDeck,
    setImageAdsPreferredView,
    startGenerationJob,
    openSocialPreview,
    openImageEditor,
    showToast,
  } = useAdCrexStore();

  const brandNames = brandKits.map((b) => b.name);
  const firstAd = generatedImageDeck[0];

  const [prompt, setPrompt] = useState<string>(
    firstAd?.prompt ||
      'Clean studio lifestyle photo of Velo Nord 24-lb commuter e-bike parked outside a sunlit cafe, bold headline space at top, warm editorial lighting.',
  );
  const [mediaType, setMediaType] = useState<string>('Image');
  const [ratio, setRatio] = useState<string>(firstAd?.ratio || '1:1');
  const [model, setModel] = useState<string>(firstAd?.model || 'Gemini');
  const [selectedBrand, setSelectedBrand] = useState<string>(
    firstAd?.brand || brandNames[0] || 'Velo Nord',
  );
  const [attachedFile, setAttachedFile] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentBrand = brandNames.includes(selectedBrand)
    ? selectedBrand
    : (brandNames[0] ?? 'Velo Nord');

  const brandOptions: DeckDropdownOption[] = brandKits.map((kit) => ({
    value: kit.name,
    label: kit.name,
    hint: kit.industry,
  }));

  const handleOpenPreview = (item: ImageDeckAdItem) => {
    openSocialPreview({
      id: item.id,
      adType: 'image',
      title: item.title,
      brand: item.brand,
      image: item.image,
      ratio: item.ratio,
      primaryCopy: item.prompt,
      bannerHeadline: item.title,
      returnTo: '/ai-image-ads',
    });
    navigate({ to: '/social-preview' });
  };

  const handleEdit = (ad: ImageDeckAdItem) => {
    openImageEditor({
      id: ad.id,
      title: ad.title,
      brand: ad.brand,
      image: ad.image,
      ratio: ad.ratio,
      headline: ad.title,
      primaryCopy: ad.prompt,
      returnTo: '/ai-image-ads',
    });
    navigate({ to: '/image-ad-editor' });
  };

  const handleGenerate = () => {
    const cleanedPrompt =
      prompt.trim() ||
      'Clean studio lifestyle photo of Velo Nord 24-lb commuter e-bike parked outside a sunlit cafe, bold headline space at top, warm editorial lighting.';
    startGenerationJob({
      source: 'image',
      brand: currentBrand,
      ratio,
      modelOrVoice: `${model} model`,
      modeLabel: `${mediaType} · ${ratio}`,
      prompt: cleanedPrompt,
      previewImage: generatedImageDeck[0]?.image ?? '',
      variations: [
        generatedImageDeck[0]?.title ?? 'Sunlit Commuter Hero · Velo Nord',
        generatedImageDeck[1]?.title ?? 'Cafe vs Home Pour · crumb&co',
        generatedImageDeck[2]?.title ?? 'Travertine Glow Flatlay · Dewy Lab',
        generatedImageDeck[3]?.title ?? 'Offer Callout Card · Velo Nord',
      ],
    });
    showToast(`Started rendering 6 image ads (${ratio} · ${currentBrand})`);
    navigate({ to: '/generating' });
  };

  return (
    <main
      id="ai-image-fullscreen-deck"
      aria-label="AI Image Ads Full-Screen Deck"
      className={`flex-1 min-h-0 relative ${
        generatedImageDeck.length === 0
          ? 'bg-light-surface p-4 sm:p-6 lg:p-8'
          : 'bg-light-surface-container p-3 sm:p-3'
      } pb-36 md:pb-52 lg:pb-48 lg:overflow-y-auto flex flex-col`}
    >
      {generatedImageDeck.length === 0 ? (
        <div className="flex-1 max-w-[1360px] w-full mx-auto flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                AI Image Ads
              </h1>
              <p className="mt-1 font-body text-body-md text-light-on-surface-variant text-pretty">
                Describe your ad concept or attach a product photo to render static and carousel formats.
              </p>
            </div>
            <span className="inline-flex self-start sm:self-auto items-center gap-2 rounded-full bg-light-surface-container px-4 py-2 font-body text-label-md text-light-on-surface-variant tabular-nums">
              <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{formatEmptyCountLabel(generatedImageDeck.length, 'image ad')}</span>
            </span>
          </div>

          <EmptyStateSection
            compact
            showShortcuts={false}
            icon={<ImageIcon className="w-6 h-6" aria-hidden="true" />}
            title={PAGE_EMPTY_STATE_PRESETS.imageDeck.title}
            description={PAGE_EMPTY_STATE_PRESETS.imageDeck.description}
            primaryAction={{
              label: PAGE_EMPTY_STATE_PRESETS.imageDeck.primaryLabel,
              onClick: () =>
                (
                  document.getElementById('image-deck-mobile-prompt') ??
                  document.getElementById('image-deck-prompt-input')
                )?.focus(),
            }}
            secondaryAction={{
              label: PAGE_EMPTY_STATE_PRESETS.imageDeck.secondaryLabel ?? 'Import Brand URL',
              to: '/brand-creation',
            }}
            ariaLabel="Empty AI image ads deck state"
            testId="image-deck-empty-state"
          />
        </div>
      ) : (
        <>
          <MobileDeckStatusBar
            badgeLabel={formatMobileDeckCountLabel(
              'AI Image Deck',
              generatedImageDeck.length,
              'Ad',
              'Ads',
            )}
            actionLabel="Prompt Editor"
            onAction={() => setImageAdsPreferredView('studio')}
          />

          <div
            data-testid="image-deck-mosaic"
            className="columns-1 sm:columns-2 lg:columns-3 gap-2.5 sm:gap-3"
          >
            {generatedImageDeck.map((ad, idx) => (
              <ImageDeckCard
                key={ad.id}
                ad={ad}
                adNumber={String(idx + 1).padStart(2, '0')}
                onOpenPreview={handleOpenPreview}
                onDownload={(item) => showToast(`Downloading "${item.title}" (${item.ratio} · PNG)`)}
                onEdit={handleEdit}
              />
            ))}
          </div>
        </>
      )}

      <ImageDeckComposerDock
        sidebarCollapsed={sidebarCollapsed}
        prompt={prompt}
        mediaType={mediaType}
        ratio={ratio}
        model={model}
        currentBrand={currentBrand}
        brandOptions={brandOptions}
        attachedFile={attachedFile}
        fileInputRef={fileInputRef}
        onPromptChange={setPrompt}
        onEnhancePrompt={() => setPrompt((prev) => enhanceImagePrompt(prev))}
        onAttachFile={(file) => {
          if (file) {
            setAttachedFile(file.name);
            showToast(`Attached reference image: ${file.name}`);
          }
        }}
        onRemoveAttachedFile={() => setAttachedFile(null)}
        onMediaTypeChange={setMediaType}
        onRatioChange={setRatio}
        onModelChange={setModel}
        onBrandChange={setSelectedBrand}
        onGenerate={handleGenerate}
      />
    </main>
  );
}

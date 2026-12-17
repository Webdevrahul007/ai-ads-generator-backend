import { useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Video } from 'lucide-react';
import type { VideoDeckAdItem } from '../assets/catalog';
import { EmptyStateSection, MobileDeckStatusBar, type DeckDropdownOption } from './common';
import { VideoDeckCard } from './decks/video/VideoDeckCard';
import { VideoDeckComposerDock } from './decks/video/VideoDeckComposerDock';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import {
  enhanceVideoPrompt,
  formatEmptyCountLabel,
  formatMobileDeckCountLabel,
  PAGE_EMPTY_STATE_PRESETS,
  toLongVideoDuration,
  toShortVideoDuration,
} from '../utils';

export function VideoAdsFullScreenDeck() {
  const navigate = useNavigate();
  const {
    brandKits,
    sidebarCollapsed,
    generatedVideoDeck,
    setVideoAdsPreferredView,
    startGenerationJob,
    openSocialPreview,
    editVideoDeckItemInStudio,
    showToast,
  } = useAdCrexStore();

  const brandNames = brandKits.map((b) => b.name);
  const firstAd = generatedVideoDeck[0];

  const [prompt, setPrompt] = useState<string>(
    firstAd?.prompt ||
      '15s Velo Nord commuter e-bike launch reel with brand colors and bold offer CTA',
  );
  const [mediaType, setMediaType] = useState<string>('Video');
  const [resolution, setResolution] = useState<string>(firstAd?.resolution || '1080p');
  const [duration, setDuration] = useState<string>(
    toLongVideoDuration(firstAd?.duration || '15s'),
  );
  const [ratio, setRatio] = useState<string>(firstAd?.ratio || '1:1');
  const [selectedBrand, setSelectedBrand] = useState<string>(
    firstAd?.brand || brandNames[0] || 'Velo Nord',
  );
  const [attachedClip, setAttachedClip] = useState<string | null>(null);
  const [unmutedIds, setUnmutedIds] = useState<Record<string, boolean>>(() =>
    generatedVideoDeck.reduce<Record<string, boolean>>((acc, item) => {
      if (item.defaultUnmuted) acc[item.id] = true;
      return acc;
    }, {}),
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentBrand = brandNames.includes(selectedBrand)
    ? selectedBrand
    : (brandNames[0] ?? 'Velo Nord');

  const brandOptions: DeckDropdownOption[] = brandKits.map((kit) => ({
    value: kit.name,
    label: kit.name,
    hint: kit.industry,
  }));

  const handleOpenPreview = (item: VideoDeckAdItem) => {
    openSocialPreview({
      id: item.id,
      adType: 'video',
      title: item.title,
      brand: item.brand,
      image: item.image,
      ratio: item.ratio,
      duration: item.duration,
      primaryCopy: item.prompt,
      bannerHeadline: item.title,
      returnTo: '/ai-video-ads',
    });
    navigate({ to: '/social-preview' });
  };

  const handleToggleAudio = (id: string) => {
    setUnmutedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleGenerate = () => {
    const shortDuration = toShortVideoDuration(duration);
    const cleanedPrompt =
      prompt.trim() ||
      '15s Velo Nord commuter e-bike launch reel with brand colors and bold offer CTA';
    startGenerationJob({
      source: 'video',
      brand: currentBrand,
      ratio,
      duration: shortDuration,
      modelOrVoice: `${resolution} · ${mediaType}`,
      modeLabel: `${shortDuration} ${mediaType} cut`,
      prompt: cleanedPrompt,
      previewImage: generatedVideoDeck[0]?.image ?? '',
      variations: [
        generatedVideoDeck[0]?.title ?? 'Commuter E-Bike · Velo Nord',
        generatedVideoDeck[1]?.title ?? '1-Hand Train Fold · Studio FX',
        generatedVideoDeck[2]?.title ?? 'Botanical Serum · Macro Reel',
        generatedVideoDeck[3]?.title ?? 'Creator POV Ride · Volumetric',
      ],
    });
    showToast(`Started rendering 6 video ads (${ratio} · ${shortDuration} · ${currentBrand})`);
    navigate({ to: '/generating' });
  };

  return (
    <main
      id="ai-video-fullscreen-deck"
      aria-label="AI Video Ads Full-Screen Deck"
      className={`flex-1 min-h-0 relative ${
        generatedVideoDeck.length === 0
          ? 'bg-light-surface p-4 sm:p-6 lg:p-8'
          : 'bg-light-surface-container p-3 sm:p-3'
      } pb-36 md:pb-52 lg:pb-48 lg:overflow-y-auto flex flex-col`}
    >
      {generatedVideoDeck.length === 0 ? (
        <div className="flex-1 max-w-[1360px] w-full mx-auto flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                AI Video Ads
              </h1>
              <p className="mt-1 font-body text-body-md text-light-on-surface-variant text-pretty">
                Describe a scene or attach a product clip to render paid-social video ads.
              </p>
            </div>
            <span className="inline-flex self-start sm:self-auto items-center gap-2 rounded-full bg-light-surface-container px-4 py-2 font-body text-label-md text-light-on-surface-variant tabular-nums">
              <Video className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{formatEmptyCountLabel(generatedVideoDeck.length, 'video ad')}</span>
            </span>
          </div>

          <EmptyStateSection
            compact
            showShortcuts={false}
            icon={<Video className="w-6 h-6" aria-hidden="true" />}
            title={PAGE_EMPTY_STATE_PRESETS.videoDeck.title}
            description={PAGE_EMPTY_STATE_PRESETS.videoDeck.description}
            primaryAction={{
              label: PAGE_EMPTY_STATE_PRESETS.videoDeck.primaryLabel,
              onClick: () =>
                (
                  document.getElementById('video-deck-mobile-prompt') ??
                  document.getElementById('deck-prompt-input')
                )?.focus(),
            }}
            secondaryAction={{
              label: PAGE_EMPTY_STATE_PRESETS.videoDeck.secondaryLabel ?? 'Import Brand URL',
              to: '/brand-creation',
            }}
            ariaLabel="Empty AI video ads deck state"
            testId="video-deck-empty-state"
          />
        </div>
      ) : (
        <>
          <MobileDeckStatusBar
            badgeLabel={formatMobileDeckCountLabel(
              'AI Video Deck',
              generatedVideoDeck.length,
              'Ad',
              'Ads',
            )}
            actionLabel="Prompt Editor"
            onAction={() => setVideoAdsPreferredView('studio')}
          />

          <div
            data-testid="video-deck-mosaic"
            className="columns-1 sm:columns-2 lg:columns-3 gap-2.5 sm:gap-3"
          >
            {generatedVideoDeck.map((ad, idx) => (
              <VideoDeckCard
                key={ad.id}
                ad={ad}
                adNumber={String(idx + 1).padStart(2, '0')}
                isUnmuted={Boolean(unmutedIds[ad.id])}
                onOpenPreview={handleOpenPreview}
                onDownload={(item) =>
                  showToast(`Downloading "${item.title}" (${item.resolution} · ${item.duration} MP4)`)
                }
                onToggleAudio={handleToggleAudio}
                onEdit={editVideoDeckItemInStudio}
              />
            ))}
          </div>
        </>
      )}

      <VideoDeckComposerDock
        sidebarCollapsed={sidebarCollapsed}
        prompt={prompt}
        mediaType={mediaType}
        resolution={resolution}
        duration={duration}
        ratio={ratio}
        currentBrand={currentBrand}
        brandOptions={brandOptions}
        attachedClip={attachedClip}
        fileInputRef={fileInputRef}
        onPromptChange={setPrompt}
        onEnhancePrompt={() => setPrompt((prev) => enhanceVideoPrompt(prev))}
        onAttachFile={(file) => {
          if (file) {
            setAttachedClip(file.name);
            showToast(`Attached reference media: ${file.name}`);
          }
        }}
        onRemoveAttachedClip={() => setAttachedClip(null)}
        onMediaTypeChange={setMediaType}
        onResolutionChange={setResolution}
        onDurationChange={setDuration}
        onRatioChange={setRatio}
        onBrandChange={setSelectedBrand}
        onGenerate={handleGenerate}
      />
    </main>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Clapperboard, UserRound } from 'lucide-react';
import { AVATAR_CATALOG, type UgcDeckAdItem } from '../assets/catalog';
import {
  AvatarPickerModal,
  EmptyStateSection,
  MobileDeckStatusBar,
  type DeckDropdownOption,
} from './common';
import { UgcDeckCard } from './decks/ugc/UgcDeckCard';
import { UgcDeckComposerDock, WAVEFORM_HEIGHTS } from './decks/ugc/UgcDeckComposerDock';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import {
  formatEmptyCountLabel,
  formatMobileDeckCountLabel,
  PAGE_EMPTY_STATE_PRESETS,
} from '../utils';

const AI_UGC_HOOK_SAMPLES = [
  'Hey! Stop scrolling if you still carry a heavy bike—watch this 24-lb Velo Nord fold in 1 second.',
  'Stop scrolling if you spend $6 every morning on iced oat lattes—pour this café cup at home for 95¢.',
  'My dermatologist told me to ditch 5 serums—one drop of 15% Vitamin C gave me this 7-day morning glow.',
  'I replaced my subway transfer with a 24-lb e-bike—48 miles per charge and zero sweat.',
] as const;

export function UgcAdsFullScreenDeck() {
  const navigate = useNavigate();
  const {
    brandKits,
    sidebarCollapsed,
    ugcDraft,
    updateUgcDraft,
    generatedUgcDeck,
    setUgcAdsPreferredView,
    ugcAvatarModalOpen,
    setUgcAvatarModalOpen,
    startGenerationJob,
    openUgcSocialPreview,
    showToast,
  } = useAdCrexStore();

  const brandNames = brandKits.map((kit) => kit.name);
  const firstAd = generatedUgcDeck[0];

  const [deckMode, setDeckMode] = useState<'text' | 'audio'>(ugcDraft.inputMode);
  const [prompt, setPrompt] = useState<string>(
    firstAd?.prompt ||
      'Hey! Stop scrolling if you still carry a heavy bike—watch this 24-lb Velo Nord fold in 1 second.',
  );
  const [sampleIndex, setSampleIndex] = useState<number>(0);
  const [voiceStyle, setVoiceStyle] = useState<string>(firstAd?.voiceStyle || 'Natural US');
  const [captionStyle, setCaptionStyle] = useState<string>(firstAd?.captionStyle || 'Bold Pop');
  const [ratio, setRatio] = useState<string>(ugcDraft.ratio || firstAd?.ratio || '9:16');
  const [selectedBrand, setSelectedBrand] = useState<string>(
    ugcDraft.brandKit || firstAd?.brand || brandNames[0] || 'Velo Nord',
  );
  const [audioFileName, setAudioFileName] = useState<string>(
    ugcDraft.audioFileName || 'velo-nord-voiceover.mp3',
  );
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [activeWaveTick, setActiveWaveTick] = useState<number>(6);
  const [unmutedIds, setUnmutedIds] = useState<Record<string, boolean>>(() =>
    generatedUgcDeck.reduce<Record<string, boolean>>((acc, item) => {
      if (item.defaultUnmuted) acc[item.id] = true;
      return acc;
    }, {}),
  );

  const audioFileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedActor =
    AVATAR_CATALOG.find((actor) => actor.id === ugcDraft.actorId) ?? AVATAR_CATALOG[0];

  const currentBrand = brandNames.includes(selectedBrand)
    ? selectedBrand
    : (brandNames[0] ?? 'Velo Nord');

  const brandOptions: DeckDropdownOption[] = brandKits.map((kit) => ({
    value: kit.name,
    label: kit.name,
    hint: kit.industry,
  }));

  useEffect(() => {
    if (!isAudioPlaying && !isRecording) return;
    const timer = window.setInterval(() => {
      setActiveWaveTick((prev) => (prev + 1) % WAVEFORM_HEIGHTS.length);
    }, 280);
    return () => window.clearInterval(timer);
  }, [isAudioPlaying, isRecording]);

  const handleModeChange = (mode: 'text' | 'audio') => {
    setDeckMode(mode);
    updateUgcDraft({ inputMode: mode });
  };

  const handleOpenPreview = (item: UgcDeckAdItem) => {
    openUgcSocialPreview({
      id: item.id,
      title: item.title,
      brand: item.brand,
      actorName: item.actorName,
      image: item.image,
      ratio: item.ratio,
      duration: item.duration,
      hookQuote: item.hookQuote,
      prompt: item.prompt,
      voiceStyle: item.voiceStyle,
      returnTo: '/ugc-ads',
    });
    navigate({ to: '/ugc-social-preview' });
  };

  const handleToggleAudio = (id: string) => {
    setUnmutedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyPrompt = (item: UgcDeckAdItem) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(item.prompt).catch(() => {});
    }
    setPrompt(item.prompt);
    if (deckMode !== 'text') handleModeChange('text');
    showToast(`Copied & loaded ${item.actorName}'s hook script`);
  };

  const handleAiScript = () => {
    const nextIdx = (sampleIndex + 1) % AI_UGC_HOOK_SAMPLES.length;
    setSampleIndex(nextIdx);
    const nextHook = AI_UGC_HOOK_SAMPLES[nextIdx];
    setPrompt(nextHook);
    updateUgcDraft({ script: nextHook.slice(0, 200) });
    showToast('Generated fresh UGC hook script');
  };

  const handleAudioUpload = (file: File | undefined) => {
    if (!file) return;
    setAudioFileName(file.name);
    setIsRecording(false);
    updateUgcDraft({ audioFileName: file.name, inputMode: 'audio' });
    showToast(`Uploaded voiceover: ${file.name}`);
  };

  const handleToggleRecord = () => {
    if (isRecording) {
      setIsRecording(false);
      setAudioFileName('recorded-voiceover.wav');
      updateUgcDraft({ audioFileName: 'recorded-voiceover.wav', inputMode: 'audio' });
      showToast('Saved recorded voiceover (0:15 · 48kHz WAV)');
      return;
    }
    setIsAudioPlaying(false);
    setIsRecording(true);
    showToast('Recording creator voiceover… click again to stop');
  };

  const handleGenerate = () => {
    const cleanedPrompt =
      deckMode === 'audio'
        ? `Lip-sync ${selectedActor.name} with ${audioFileName} for ${currentBrand}`
        : prompt.trim() ||
          `Hey! Stop scrolling if you still carry a heavy bike—watch this 24-lb ${currentBrand} fold in 1 second.`;

    startGenerationJob({
      source: 'ugc',
      brand: currentBrand,
      ratio,
      duration: '15s',
      modelOrVoice: deckMode === 'audio' ? audioFileName : `${voiceStyle} · ${captionStyle}`,
      modeLabel:
        deckMode === 'audio'
          ? `Audio lip-sync UGC cut · ${selectedActor.name}`
          : `AI Creator UGC cut · ${selectedActor.name}`,
      prompt: cleanedPrompt,
      previewImage: selectedActor.image,
      variations: [
        `${selectedActor.name} · Hook take 1`,
        `${selectedActor.name} · Demo cut`,
        `${selectedActor.name} · ${captionStyle} captions`,
        `${selectedActor.name} · CTA closer`,
      ],
    });
    showToast(
      deckMode === 'audio'
        ? `Started rendering 6 audio-synced UGC ads (${selectedActor.name} · ${currentBrand})`
        : `Started rendering 6 UGC ads (${selectedActor.name} · ${ratio} · ${currentBrand})`,
    );
    navigate({ to: '/generating' });
  };

  return (
    <main
      id="ugc-fullscreen-deck"
      aria-label="UGC Ads Full-Screen Deck"
      className={`flex-1 min-h-0 relative ${
        generatedUgcDeck.length === 0
          ? 'bg-light-surface p-4 sm:p-6 lg:p-8'
          : 'bg-light-surface-container p-3 sm:p-3'
      } pb-36 md:pb-60 lg:pb-52 lg:overflow-y-auto flex flex-col`}
    >
      {generatedUgcDeck.length === 0 ? (
        <div className="flex-1 max-w-[1360px] w-full mx-auto flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                UGC Video Ads
              </h1>
              <p className="mt-1 font-body text-body-md text-light-on-surface-variant text-pretty">
                Generate talking-head AI creator ads with synchronized voiceovers and captions.
              </p>
            </div>
            <span className="inline-flex self-start sm:self-auto items-center gap-2 rounded-full bg-light-surface-container px-4 py-2 font-body text-label-md text-light-on-surface-variant tabular-nums">
              <Clapperboard className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{formatEmptyCountLabel(generatedUgcDeck.length, 'UGC video')}</span>
            </span>
          </div>

          <EmptyStateSection
            compact
            showShortcuts={false}
            icon={<Clapperboard className="w-6 h-6" aria-hidden="true" />}
            title={PAGE_EMPTY_STATE_PRESETS.ugcDeck.title}
            description={PAGE_EMPTY_STATE_PRESETS.ugcDeck.description}
            primaryAction={{
              label: PAGE_EMPTY_STATE_PRESETS.ugcDeck.primaryLabel,
              onClick: () => {
                if (deckMode !== 'text') handleModeChange('text');
                window.setTimeout(
                  () =>
                    (
                      document.getElementById('ugc-deck-mobile-prompt') ??
                      document.getElementById('ugc-deck-prompt')
                    )?.focus(),
                  50,
                );
              },
            }}
            secondaryAction={{
              label: PAGE_EMPTY_STATE_PRESETS.ugcDeck.secondaryLabel ?? 'Choose AI Creator',
              onClick: () => setUgcAvatarModalOpen(true),
              icon: <UserRound className="w-4 h-4 shrink-0" aria-hidden="true" />,
            }}
            ariaLabel="Empty UGC video deck state"
            testId="ugc-deck-empty-state"
          />
        </div>
      ) : (
        <>
          <MobileDeckStatusBar
            badgeLabel={formatMobileDeckCountLabel(
              'UGC Video Deck',
              generatedUgcDeck.length,
              'Ad',
              'Ads',
            )}
            actionLabel="Studio Editor"
            onAction={() => setUgcAdsPreferredView('studio')}
          />

          <div
            data-testid="ugc-deck-mosaic"
            className="columns-1 sm:columns-2 lg:columns-3 gap-2.5 sm:gap-3"
          >
            {generatedUgcDeck.map((ad, idx) => (
              <UgcDeckCard
                key={ad.id}
                ad={ad}
                adNumber={idx + 1}
                isUnmuted={Boolean(unmutedIds[ad.id])}
                onOpenPreview={handleOpenPreview}
                onDownload={(item) =>
                  showToast(`Downloading "${item.title}" (${item.ratio} · ${item.duration} UGC MP4)`)
                }
                onToggleAudio={handleToggleAudio}
                onCopyPrompt={handleCopyPrompt}
              />
            ))}
          </div>
        </>
      )}

      <UgcDeckComposerDock
        sidebarCollapsed={sidebarCollapsed}
        deckMode={deckMode}
        prompt={prompt}
        selectedActorName={selectedActor.name}
        voiceStyle={voiceStyle}
        captionStyle={captionStyle}
        ratio={ratio}
        currentBrand={currentBrand}
        brandOptions={brandOptions}
        audioFileName={audioFileName}
        isAudioPlaying={isAudioPlaying}
        isRecording={isRecording}
        activeWaveTick={activeWaveTick}
        audioFileInputRef={audioFileInputRef}
        onModeChange={handleModeChange}
        onPromptChange={setPrompt}
        onAiScript={handleAiScript}
        onOpenAvatarPicker={() => setUgcAvatarModalOpen(true)}
        onVoiceStyleChange={setVoiceStyle}
        onCaptionStyleChange={setCaptionStyle}
        onRatioChange={setRatio}
        onBrandChange={(val) => {
          setSelectedBrand(val);
          updateUgcDraft({ brandKit: val });
        }}
        onAudioUpload={handleAudioUpload}
        onToggleAudioPlay={() => {
          setIsRecording(false);
          setIsAudioPlaying((prev) => !prev);
        }}
        onToggleRecord={handleToggleRecord}
        onGenerate={handleGenerate}
      />

      <AvatarPickerModal
        open={ugcAvatarModalOpen}
        selectedActorId={selectedActor.id}
        onSelect={(actor) => {
          updateUgcDraft({ actorId: actor.id, voice: actor.voice });
          showToast(`Selected actor: ${actor.label}`);
        }}
        onClose={() => setUgcAvatarModalOpen(false)}
      />
    </main>
  );
}

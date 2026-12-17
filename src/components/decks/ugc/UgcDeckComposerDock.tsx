import React, { useState } from 'react';
import {
  AudioLines,
  Captions,
  ChevronRight,
  FilePenLine,
  Mic,
  Palette,
  Pause,
  Play,
  Smartphone,
  Sparkles,
  Upload,
  UserRound,
} from 'lucide-react';
import {
  DeckDropdown,
  MobileDeckComposer,
  type DeckDropdownOption,
} from '../../common';
import { formatUgcDeckSummary } from '../../../utils';

export const UGC_VOICE_STYLE_OPTIONS: readonly DeckDropdownOption[] = [
  { value: 'Natural US', label: 'Natural US', hint: 'Conversational host' },
  { value: 'Energetic UK', label: 'Energetic UK', hint: 'Fast-paced hook' },
  { value: 'Warm Creator', label: 'Warm Creator', hint: 'Storytelling tone' },
];

export const UGC_CAPTION_STYLE_OPTIONS: readonly DeckDropdownOption[] = [
  { value: 'Bold Pop', label: 'Bold Pop', hint: 'High-retention TikTok' },
  { value: 'Editorial', label: 'Editorial', hint: 'Clean brand captions' },
  { value: 'Minimal', label: 'Minimal', hint: 'Subtle lower third' },
];

export const UGC_DECK_RATIO_OPTIONS: readonly DeckDropdownOption[] = [
  { value: '9:16', label: '9:16', hint: 'TikTok & Reels' },
  { value: '4:5', label: '4:5', hint: 'Meta feed vertical' },
  { value: '1:1', label: '1:1', hint: 'Square social' },
  { value: '16:9', label: '16:9', hint: 'YouTube landscape' },
];

const UGC_MODE_OPTIONS: readonly DeckDropdownOption[] = [
  { value: 'text', label: 'Text Script' },
  { value: 'audio', label: 'Audio Voiceover' },
];

export const WAVEFORM_HEIGHTS = [
  'h-2',
  'h-4',
  'h-6',
  'h-3',
  'h-5',
  'h-6',
  'h-4',
  'h-2',
  'h-5',
  'h-3',
  'h-4',
  'h-2',
] as const;

interface UgcDeckComposerDockProps {
  sidebarCollapsed: boolean;
  deckMode: 'text' | 'audio';
  prompt: string;
  selectedActorName: string;
  voiceStyle: string;
  captionStyle: string;
  ratio: string;
  currentBrand: string;
  brandOptions: DeckDropdownOption[];
  audioFileName: string;
  isAudioPlaying: boolean;
  isRecording: boolean;
  activeWaveTick: number;
  audioFileInputRef: React.RefObject<HTMLInputElement | null>;
  onModeChange: (mode: 'text' | 'audio') => void;
  onPromptChange: (value: string) => void;
  onAiScript: () => void;
  onOpenAvatarPicker: () => void;
  onVoiceStyleChange: (value: string) => void;
  onCaptionStyleChange: (value: string) => void;
  onRatioChange: (value: string) => void;
  onBrandChange: (value: string) => void;
  onAudioUpload: (file: File | undefined) => void;
  onToggleAudioPlay: () => void;
  onToggleRecord: () => void;
  onGenerate: () => void;
}

export function UgcDeckComposerDock({
  sidebarCollapsed,
  deckMode,
  prompt,
  selectedActorName,
  voiceStyle,
  captionStyle,
  ratio,
  currentBrand,
  brandOptions,
  audioFileName,
  isAudioPlaying,
  isRecording,
  activeWaveTick,
  audioFileInputRef,
  onModeChange,
  onPromptChange,
  onAiScript,
  onOpenAvatarPicker,
  onVoiceStyleChange,
  onCaptionStyleChange,
  onRatioChange,
  onBrandChange,
  onAudioUpload,
  onToggleAudioPlay,
  onToggleRecord,
  onGenerate,
}: UgcDeckComposerDockProps) {
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);

  return (
    <>
      <input
        ref={audioFileInputRef}
        type="file"
        accept="audio/mpeg,audio/wav,audio/*"
        className="hidden"
        onChange={(e) => onAudioUpload(e.target.files?.[0])}
      />

      {/* Mobile Bottom Capsule + Expandable Deck Options Sheet */}
      <MobileDeckComposer
        idPrefix="ugc-deck"
        optionsOpen={mobileOptionsOpen}
        onToggleOptions={() => setMobileOptionsOpen((open) => !open)}
        onCloseOptions={() => setMobileOptionsOpen(false)}
        optionFields={[
          {
            kind: 'select',
            id: 'ugc-mobile-opt-mode',
            label: 'Input Mode',
            value: deckMode,
            options: UGC_MODE_OPTIONS,
            onChange: (value) => onModeChange(value as 'text' | 'audio'),
          },
          {
            kind: 'button',
            id: 'ugc-mobile-opt-actor',
            label: 'AI Creator',
            displayValue: selectedActorName,
            onClick: () => {
              setMobileOptionsOpen(false);
              onOpenAvatarPicker();
            },
            icon: <ChevronRight className="w-3.5 h-3.5 text-light-on-surface-variant" aria-hidden="true" />,
          },
          {
            kind: 'select',
            id: 'ugc-mobile-opt-voice',
            label: 'Voice Style',
            value: voiceStyle,
            options: UGC_VOICE_STYLE_OPTIONS,
            onChange: onVoiceStyleChange,
          },
          {
            kind: 'select',
            id: 'ugc-mobile-opt-caption',
            label: 'Caption Style',
            value: captionStyle,
            options: UGC_CAPTION_STYLE_OPTIONS,
            onChange: onCaptionStyleChange,
          },
          {
            kind: 'select',
            id: 'ugc-mobile-opt-ratio',
            label: 'Aspect Ratio',
            value: ratio,
            options: UGC_DECK_RATIO_OPTIONS,
            onChange: onRatioChange,
            tabularNums: true,
          },
          {
            kind: 'select',
            id: 'ugc-mobile-opt-brand',
            label: 'Brand Kit',
            value: currentBrand,
            options: brandOptions,
            onChange: onBrandChange,
          },
        ]}
        quickActions={
          deckMode === 'audio'
            ? [
                {
                  id: 'ugc-mobile-upload-audio-btn',
                  label: 'Upload Audio',
                  icon: <Upload className="w-3.5 h-3.5" aria-hidden="true" />,
                  onClick: () => audioFileInputRef.current?.click(),
                  variant: 'neutral',
                },
                {
                  id: 'ugc-mobile-record-btn',
                  label: isRecording ? 'Stop Recording' : 'Record Voice',
                  icon: <Mic className="w-3.5 h-3.5" aria-hidden="true" />,
                  onClick: onToggleRecord,
                  variant: 'highlight',
                  ariaPressed: isRecording,
                },
              ]
            : [
                {
                  id: 'ugc-mobile-choose-actor-btn',
                  label: 'Choose Creator',
                  icon: <UserRound className="w-3.5 h-3.5" aria-hidden="true" />,
                  onClick: () => {
                    setMobileOptionsOpen(false);
                    onOpenAvatarPicker();
                  },
                  variant: 'neutral',
                },
                {
                  id: 'ugc-mobile-ai-script-btn',
                  label: 'AI Script',
                  icon: <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />,
                  onClick: onAiScript,
                  variant: 'highlight',
                },
              ]
        }
        customInputRow={
          deckMode === 'audio' ? (
            <div className="flex-1 min-w-0 flex items-center gap-2 rounded-lg bg-light-surface border border-light-outline-variant px-2.5 py-1.5">
              <button
                id="ugc-mobile-audio-play-btn"
                type="button"
                aria-label={isAudioPlaying ? 'Pause uploaded audio track' : 'Play uploaded audio track'}
                aria-pressed={isAudioPlaying}
                onClick={onToggleAudioPlay}
                className="w-7 h-7 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0"
              >
                {isAudioPlaying ? (
                  <Pause className="w-3 h-3 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="w-3 h-3 fill-current ml-0.5" aria-hidden="true" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <p className="font-body text-label-md text-light-on-surface truncate">
                  {isRecording ? 'Recording voiceover…' : audioFileName}
                </p>
                <p className="font-body text-label-sm text-light-on-surface-variant truncate tabular-nums">
                  {isRecording ? 'Live mic · 48kHz WAV' : isAudioPlaying ? 'Playing · 0:15' : '0:15 · Audio Ready'}
                </p>
              </div>
            </div>
          ) : undefined
        }
        prompt={prompt}
        promptPlaceholder="Write your UGC hook script or paste product URL..."
        promptAriaLabel="Write your UGC hook script or paste product URL"
        onPromptChange={onPromptChange}
        onGenerate={onGenerate}
        generateAriaLabel="Generate UGC ads"
        onQuickSparkle={deckMode === 'audio' ? onToggleRecord : onAiScript}
        quickSparkleAriaLabel={deckMode === 'audio' ? 'Record voiceover audio' : 'Generate AI UGC script'}
        summaryText={formatUgcDeckSummary({
          mode: deckMode,
          actorName: selectedActorName,
          ratio,
          brand: currentBrand,
        })}
        summaryTestId="ugc-mobile-deck-summary"
      />

      {/* Desktop & Tablet Floating Composer */}
      <div
        className={`hidden md:flex fixed bottom-4 inset-x-4 z-40 justify-center pointer-events-none transition-[left] duration-200 ${
          sidebarCollapsed ? 'lg:left-[98px] lg:right-6' : 'lg:left-[274px] lg:right-6'
        }`}
      >
        <div className="pointer-events-auto w-full max-w-[840px] flex flex-col items-start">
          {/* Outside Top-Left Corner Mode Tabs */}
          <div
            role="tablist"
            aria-label="UGC composer input mode"
            className="ml-5 sm:ml-8 -mb-1.5 z-0 inline-flex items-center gap-1 rounded-t-xl bg-light-surface-card/95 backdrop-blur-md border border-b-0 border-light-outline-variant px-2 pt-1.5 pb-2 shadow-sm"
          >
            <button
              id="ugc-deck-tab-text"
              type="button"
              role="tab"
              aria-selected={deckMode === 'text'}
              onClick={() => onModeChange('text')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-body text-label-sm transition-colors ${
                deckMode === 'text'
                  ? 'text-accent font-medium'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <FilePenLine className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Text Script</span>
            </button>
            <button
              id="ugc-deck-tab-audio"
              type="button"
              role="tab"
              aria-selected={deckMode === 'audio'}
              onClick={() => onModeChange('audio')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-body text-label-sm transition-colors ${
                deckMode === 'audio'
                  ? 'text-accent font-medium'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <AudioLines className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Audio</span>
            </button>
          </div>

          <section
            aria-label={
              deckMode === 'audio' ? 'Floating UGC audio composer' : 'Floating UGC script composer'
            }
            className="relative z-10 w-full rounded-xl bg-light-surface-card/95 backdrop-blur-md border border-light-outline-variant p-3.5 sm:p-4 shadow-xl flex flex-col gap-3"
          >
            {deckMode === 'text' ? (
              <>
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onModeChange('audio')}
                      aria-label="Switch to audio or record voiceover"
                      title="Switch to audio / voiceover"
                      className="w-8 h-8 rounded-full bg-light-surface-container border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface hover:bg-pastel-yellow dark:hover:text-[#131314] shrink-0 transition-colors"
                    >
                      <Mic className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <input
                      id="ugc-deck-prompt"
                      type="text"
                      value={prompt}
                      onChange={(e) => onPromptChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          onGenerate();
                        }
                      }}
                      placeholder="Write your UGC hook script or paste product URL..."
                      aria-label="Write your UGC hook script or paste product URL"
                      className="w-full min-w-0 border-0 bg-transparent p-1 font-body text-body-sm sm:text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none"
                    />
                  </div>
                  <button
                    id="ugc-deck-ai-script"
                    type="button"
                    onClick={onAiScript}
                    aria-label="AI Script"
                    className="inline-flex items-center gap-1.5 rounded-full bg-pastel-yellow border border-light-outline-variant px-3 py-1.5 font-body text-label-sm text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314] dark:border-[#FFE27A] hover:bg-pastel-yellow-deep dark:hover:bg-[#FFD23F] shrink-0 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">AI Script</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <button
                      id="ugc-deck-actor-btn"
                      type="button"
                      onClick={onOpenAvatarPicker}
                      className="inline-flex items-center gap-1.5 rounded-full bg-pastel-pink/70 border border-light-outline-variant px-3 py-1 font-body text-label-sm text-light-on-surface hover:bg-pastel-pink transition-colors whitespace-nowrap"
                    >
                      <UserRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Actor: {selectedActorName}</span>
                    </button>

                    <DeckDropdown
                      id="ugc-deck-voice"
                      ariaLabel="Voice style"
                      value={voiceStyle}
                      options={UGC_VOICE_STYLE_OPTIONS}
                      onChange={onVoiceStyleChange}
                      placement="top"
                      compact
                      icon={
                        <Mic
                          className="w-3.5 h-3.5 text-light-on-surface-variant"
                          aria-hidden="true"
                        />
                      }
                      menuMinWidthClass="min-w-[186px]"
                    />

                    <DeckDropdown
                      id="ugc-deck-caption"
                      ariaLabel="Caption style"
                      value={captionStyle}
                      options={UGC_CAPTION_STYLE_OPTIONS}
                      onChange={onCaptionStyleChange}
                      placement="top"
                      compact
                      icon={
                        <Captions
                          className="w-3.5 h-3.5 text-light-on-surface-variant"
                          aria-hidden="true"
                        />
                      }
                      menuMinWidthClass="min-w-[176px]"
                    />

                    <DeckDropdown
                      id="ugc-deck-ratio"
                      ariaLabel="Aspect ratio"
                      value={ratio}
                      options={UGC_DECK_RATIO_OPTIONS}
                      onChange={onRatioChange}
                      placement="top"
                      compact
                      tabularNums
                      icon={
                        <Smartphone
                          className="w-3.5 h-3.5 text-light-on-surface-variant"
                          aria-hidden="true"
                        />
                      }
                      menuMinWidthClass="min-w-[164px]"
                    />

                    <DeckDropdown
                      id="ugc-deck-brand-pill"
                      ariaLabel="Brand Kit"
                      value={currentBrand}
                      options={brandOptions}
                      onChange={onBrandChange}
                      placement="top"
                      compact
                      variant="brand"
                      icon={
                        <Palette
                          className="w-3.5 h-3.5 text-light-on-surface"
                          aria-hidden="true"
                        />
                      }
                      menuMinWidthClass="min-w-[196px]"
                    />
                  </div>

                  <button
                    id="ugc-deck-generate-btn"
                    type="button"
                    onClick={onGenerate}
                    className="inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md hover:-translate-y-0.5 transition-transform shrink-0"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Generate UGC</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 w-full sm:w-auto sm:flex-1 min-w-0 rounded-xl bg-light-surface border border-light-outline-variant px-3 py-2">
                    <button
                      id="ugc-audio-play-btn"
                      type="button"
                      aria-label={
                        isAudioPlaying ? 'Pause uploaded audio track' : 'Play uploaded audio track'
                      }
                      aria-pressed={isAudioPlaying}
                      onClick={onToggleAudioPlay}
                      className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
                    >
                      {isAudioPlaying ? (
                        <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
                      )}
                    </button>
                    <div className="flex flex-col min-w-0">
                      <span
                        id="ugc-audio-file-name"
                        className="font-body text-label-md text-light-on-surface truncate"
                      >
                        {isRecording ? 'Recording voiceover…' : audioFileName}
                      </span>
                      <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                        {isRecording
                          ? 'Live mic · 48kHz WAV'
                          : isAudioPlaying
                            ? 'Playing · 0:15 · 48kHz WAV/MP3'
                            : '0:15 · 48kHz WAV/MP3'}
                      </span>
                    </div>
                    <div className="hidden sm:flex items-center gap-1 ml-auto px-2" aria-hidden="true">
                      {WAVEFORM_HEIGHTS.map((heightClass, idx) => {
                        const isHighlighted =
                          isAudioPlaying || isRecording ? idx <= activeWaveTick : idx < 7;
                        const isAccentBar = isRecording
                          ? idx === activeWaveTick
                          : idx === 2 || idx === 4 || (isAudioPlaying && idx === activeWaveTick);
                        return (
                          <span
                            key={idx}
                            className={`w-1 ${heightClass} rounded-full transition-colors ${
                              isAccentBar
                                ? 'bg-accent'
                                : isHighlighted
                                  ? 'bg-light-primary'
                                  : 'bg-light-outline'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      id="ugc-audio-upload-btn"
                      type="button"
                      onClick={() => audioFileInputRef.current?.click()}
                      aria-label="Upload audio file"
                      className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container border border-light-outline-variant px-3 py-2 font-body text-label-sm text-light-on-surface hover:bg-pastel-blue transition-colors whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Upload Audio</span>
                    </button>
                    <button
                      id="ugc-audio-record-btn"
                      type="button"
                      aria-pressed={isRecording}
                      onClick={onToggleRecord}
                      aria-label={isRecording ? 'Stop recording voiceover' : 'Record voiceover audio'}
                      className={`inline-flex items-center gap-1.5 rounded-full border border-light-outline-variant px-3 py-2 font-body text-label-sm transition-colors whitespace-nowrap ${
                        isRecording
                          ? 'bg-pastel-yellow text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314]'
                          : 'bg-pastel-pink text-light-on-surface hover:bg-pastel-yellow dark:hover:text-[#131314]'
                      }`}
                    >
                      <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{isRecording ? 'Stop' : 'Record'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
                  <div className="flex flex-wrap items-center gap-2">
                    <DeckDropdown
                      id="ugc-audio-brand-pill"
                      ariaLabel="Select brand"
                      value={currentBrand}
                      options={brandOptions}
                      onChange={onBrandChange}
                      placement="top"
                      compact
                      variant="brand"
                      icon={
                        <Palette
                          className="w-3.5 h-3.5 text-light-on-surface"
                          aria-hidden="true"
                        />
                      }
                      menuMinWidthClass="min-w-[196px]"
                    />

                    <DeckDropdown
                      id="ugc-audio-ratio-select"
                      ariaLabel="Select aspect ratio"
                      value={ratio}
                      options={UGC_DECK_RATIO_OPTIONS}
                      onChange={onRatioChange}
                      placement="top"
                      compact
                      tabularNums
                      icon={
                        <Smartphone
                          className="w-3.5 h-3.5 text-light-on-surface-variant"
                          aria-hidden="true"
                        />
                      }
                      menuMinWidthClass="min-w-[164px]"
                    />
                  </div>

                  <button
                    id="ugc-deck-generate-btn"
                    type="button"
                    onClick={onGenerate}
                    className="inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md hover:-translate-y-0.5 transition-transform shrink-0"
                  >
                    <AudioLines className="w-4 h-4" aria-hidden="true" />
                    <span>Generate UGC</span>
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

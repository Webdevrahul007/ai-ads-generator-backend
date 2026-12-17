import React, { useState } from 'react';
import {
  Clock,
  Film,
  Monitor,
  Palette,
  Paperclip,
  Sparkles,
  Square,
  Video,
  X,
} from 'lucide-react';
import {
  DeckDropdown,
  MobileDeckComposer,
  type DeckDropdownOption,
} from '../../common';
import { formatVideoDeckSummary } from '../../../utils';

const DECK_MEDIA_TYPE_OPTIONS: readonly DeckDropdownOption[] = [
  { value: 'Video', label: 'Video', hint: 'AI video ad' },
  { value: 'UGC Video', label: 'UGC Video', hint: 'Creator hook cut' },
  { value: 'Image to Video', label: 'Image to Video', hint: 'Animate product shot' },
];

const DECK_RESOLUTION_OPTIONS: readonly DeckDropdownOption[] = [
  { value: '1080p', label: '1080p', hint: 'Full HD export' },
  { value: '720p', label: '720p', hint: 'Fast draft render' },
  { value: '360p', label: '360p', hint: 'Quick preview' },
];

const DECK_DURATION_OPTIONS: readonly DeckDropdownOption[] = [
  { value: '6 Seconds', label: '6 Seconds', hint: 'Bumper hook' },
  { value: '15 Seconds', label: '15 Seconds', hint: 'Paid social cut' },
  { value: '30 Seconds', label: '30 Seconds', hint: 'Full story arc' },
];

const DECK_RATIO_OPTIONS: readonly DeckDropdownOption[] = [
  { value: '1:1', label: '1:1', hint: 'Meta square' },
  { value: '9:16', label: '9:16', hint: 'TikTok & Reels' },
  { value: '16:9', label: '16:9', hint: 'YouTube landscape' },
];

interface VideoDeckComposerDockProps {
  sidebarCollapsed: boolean;
  prompt: string;
  mediaType: string;
  resolution: string;
  duration: string;
  ratio: string;
  currentBrand: string;
  brandOptions: DeckDropdownOption[];
  attachedClip: string | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onPromptChange: (value: string) => void;
  onEnhancePrompt: () => void;
  onAttachFile: (file: File | undefined) => void;
  onRemoveAttachedClip: () => void;
  onMediaTypeChange: (value: string) => void;
  onResolutionChange: (value: string) => void;
  onDurationChange: (value: string) => void;
  onRatioChange: (value: string) => void;
  onBrandChange: (value: string) => void;
  onGenerate: () => void;
}

export function VideoDeckComposerDock({
  sidebarCollapsed,
  prompt,
  mediaType,
  resolution,
  duration,
  ratio,
  currentBrand,
  brandOptions,
  attachedClip,
  fileInputRef,
  onPromptChange,
  onEnhancePrompt,
  onAttachFile,
  onRemoveAttachedClip,
  onMediaTypeChange,
  onResolutionChange,
  onDurationChange,
  onRatioChange,
  onBrandChange,
  onGenerate,
}: VideoDeckComposerDockProps) {
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,image/*"
        className="hidden"
        onChange={(e) => onAttachFile(e.target.files?.[0])}
      />

      {/* Mobile Bottom Capsule + Expandable Deck Options Sheet */}
      <MobileDeckComposer
        idPrefix="video-deck"
        optionsOpen={mobileOptionsOpen}
        onToggleOptions={() => setMobileOptionsOpen((open) => !open)}
        onCloseOptions={() => setMobileOptionsOpen(false)}
        optionFields={[
          {
            kind: 'select',
            id: 'video-mobile-opt-type',
            label: 'Video Mode',
            value: mediaType,
            options: DECK_MEDIA_TYPE_OPTIONS,
            onChange: onMediaTypeChange,
          },
          {
            kind: 'select',
            id: 'video-mobile-opt-resolution',
            label: 'Resolution',
            value: resolution,
            options: DECK_RESOLUTION_OPTIONS,
            onChange: onResolutionChange,
            tabularNums: true,
          },
          {
            kind: 'select',
            id: 'video-mobile-opt-duration',
            label: 'Duration',
            value: duration,
            options: DECK_DURATION_OPTIONS,
            onChange: onDurationChange,
            tabularNums: true,
          },
          {
            kind: 'select',
            id: 'video-mobile-opt-ratio',
            label: 'Aspect Ratio',
            value: ratio,
            options: DECK_RATIO_OPTIONS,
            onChange: onRatioChange,
            tabularNums: true,
          },
          {
            kind: 'select',
            id: 'video-mobile-opt-brand',
            label: 'Brand Kit',
            value: currentBrand,
            options: brandOptions,
            onChange: onBrandChange,
            fullWidth: true,
          },
        ]}
        quickActions={[
          {
            id: 'video-mobile-attach-btn',
            label: attachedClip ? 'Replace Clip' : 'Reference Clip',
            icon: <Film className="w-3.5 h-3.5" aria-hidden="true" />,
            onClick: () => fileInputRef.current?.click(),
            variant: 'neutral',
          },
          {
            id: 'video-mobile-enhance-action',
            label: 'Enhance Prompt',
            icon: <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />,
            onClick: onEnhancePrompt,
            variant: 'highlight',
          },
        ]}
        attachedAttachmentBar={
          attachedClip ? (
            <div className="inline-flex self-start items-center gap-1.5 rounded-full bg-pastel-blue/50 border border-light-outline-variant px-2.5 py-0.5 font-body text-label-sm text-light-on-surface">
              <Video className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[200px]">{attachedClip}</span>
              <button
                type="button"
                onClick={onRemoveAttachedClip}
                aria-label="Remove attached reference clip"
                className="hover:text-accent"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          ) : undefined
        }
        prompt={prompt}
        promptPlaceholder="Write your key message and desired video..."
        promptAriaLabel="Write your key message and desired video"
        onPromptChange={onPromptChange}
        onGenerate={onGenerate}
        generateAriaLabel="Generate video ads"
        onQuickSparkle={onEnhancePrompt}
        quickSparkleAriaLabel="Enhance prompt"
        summaryText={formatVideoDeckSummary({
          resolution,
          duration,
          ratio,
          brand: currentBrand,
        })}
        summaryTestId="video-mobile-deck-summary"
      />

      {/* Desktop & Tablet Floating Composer */}
      <div
        className={`hidden md:flex fixed bottom-4 inset-x-4 z-40 justify-center pointer-events-none transition-[left] duration-200 ${
          sidebarCollapsed ? 'lg:left-[98px] lg:right-6' : 'lg:left-[274px] lg:right-6'
        }`}
      >
        <section
          aria-label="Floating video prompt composer"
          className="pointer-events-auto w-full max-w-[820px] rounded-xl bg-light-surface-card/95 backdrop-blur-md border border-light-outline-variant p-3.5 sm:p-4 shadow-xl flex flex-col gap-3"
        >
          {/* Top Input Row */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach product clip or image"
                title="Attach product clip or image"
                className="w-8 h-8 rounded-full bg-light-surface-container border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface shrink-0 transition-colors"
              >
                <Paperclip className="w-4 h-4" aria-hidden="true" />
              </button>
              <input
                id="deck-prompt-input"
                type="text"
                value={prompt}
                onChange={(e) => onPromptChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onGenerate();
                  }
                }}
                placeholder="Write your key message and desired video..."
                aria-label="Write your key message and desired video"
                className="w-full min-w-0 border-0 bg-transparent p-1 font-body text-body-sm sm:text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none"
              />
            </div>

            <button
              id="deck-ai-enhance"
              type="button"
              onClick={onEnhancePrompt}
              aria-label="Generate with AI"
              className="inline-flex items-center gap-1.5 rounded-full bg-pastel-yellow border border-light-outline-variant px-3 py-1.5 font-body text-label-sm text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314] dark:border-[#FFE27A] hover:bg-pastel-yellow-deep dark:hover:bg-[#FFD23F] shrink-0 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Generate with AI</span>
            </button>
          </div>

          {attachedClip && (
            <div className="inline-flex self-start items-center gap-2 rounded-full bg-pastel-blue/50 border border-light-outline-variant px-3 py-1 font-body text-label-sm text-light-on-surface">
              <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[220px]">{attachedClip}</span>
              <button
                type="button"
                onClick={onRemoveAttachedClip}
                aria-label="Remove attached reference clip"
                className="hover:text-accent"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Bottom Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <DeckDropdown
                id="deck-media-type"
                ariaLabel="Media type"
                value={mediaType}
                options={DECK_MEDIA_TYPE_OPTIONS}
                onChange={onMediaTypeChange}
                placement="top"
                compact
                icon={
                  <Video className="w-3.5 h-3.5 text-light-on-surface-variant" aria-hidden="true" />
                }
                menuMinWidthClass="min-w-[186px]"
              />

              <DeckDropdown
                id="deck-resolution"
                ariaLabel="Resolution"
                value={resolution}
                options={DECK_RESOLUTION_OPTIONS}
                onChange={onResolutionChange}
                placement="top"
                compact
                tabularNums
                icon={
                  <Monitor
                    className="w-3.5 h-3.5 text-light-on-surface-variant"
                    aria-hidden="true"
                  />
                }
                menuMinWidthClass="min-w-[164px]"
              />

              <DeckDropdown
                id="deck-duration"
                ariaLabel="Duration"
                value={duration}
                options={DECK_DURATION_OPTIONS}
                onChange={onDurationChange}
                placement="top"
                compact
                tabularNums
                icon={
                  <Clock className="w-3.5 h-3.5 text-light-on-surface-variant" aria-hidden="true" />
                }
                menuMinWidthClass="min-w-[172px]"
              />

              <DeckDropdown
                id="deck-ratio"
                ariaLabel="Aspect ratio"
                value={ratio}
                options={DECK_RATIO_OPTIONS}
                onChange={onRatioChange}
                placement="top"
                compact
                tabularNums
                icon={
                  <Square
                    className="w-3.5 h-3.5 text-light-on-surface-variant"
                    aria-hidden="true"
                  />
                }
                menuMinWidthClass="min-w-[168px]"
              />

              <DeckDropdown
                id="deck-brand-pill"
                ariaLabel="Brand Kit"
                value={currentBrand}
                options={brandOptions}
                onChange={onBrandChange}
                placement="top"
                compact
                variant="brand"
                icon={<Palette className="w-3.5 h-3.5 text-light-on-surface" aria-hidden="true" />}
                menuMinWidthClass="min-w-[196px]"
              />
            </div>

            <button
              id="deck-generate-btn"
              type="button"
              onClick={onGenerate}
              className="inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md hover:-translate-y-0.5 transition-transform shrink-0"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Generate</span>
            </button>
          </div>
        </section>
      </div>
    </>
  );
}

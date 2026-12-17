import React, { useState } from 'react';
import {
  Image as ImageIcon,
  ImagePlus,
  Palette,
  Paperclip,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  DeckDropdown,
  MobileDeckComposer,
  type DeckDropdownOption,
} from '../../common';
import { formatImageDeckSummary } from '../../../utils';

const IMAGE_DECK_MEDIA_TYPE_OPTIONS: readonly DeckDropdownOption[] = [
  { value: 'Image', label: 'Image', hint: 'Text to image' },
  { value: 'Image to Image', label: 'Image to Image', hint: 'Reference remix' },
  { value: 'Product Shot', label: 'Product Shot', hint: 'Studio scene' },
];

const IMAGE_DECK_RATIO_OPTIONS: readonly DeckDropdownOption[] = [
  { value: '1:1', label: '1:1', hint: 'Feed square' },
  { value: '4:5', label: '4:5', hint: 'IG portrait' },
  { value: '9:16', label: '9:16', hint: 'Stories & Reels' },
  { value: '2:3', label: '2:3', hint: 'Pinterest pin' },
];

const IMAGE_DECK_MODEL_OPTIONS: readonly DeckDropdownOption[] = [
  { value: 'Gemini', label: 'Gemini', hint: 'Fast studio render' },
  { value: 'Gemini Pro', label: 'Gemini Pro', hint: 'High-detail lighting' },
];

interface ImageDeckComposerDockProps {
  sidebarCollapsed: boolean;
  prompt: string;
  mediaType: string;
  ratio: string;
  model: string;
  currentBrand: string;
  brandOptions: DeckDropdownOption[];
  attachedFile: string | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onPromptChange: (value: string) => void;
  onEnhancePrompt: () => void;
  onAttachFile: (file: File | undefined) => void;
  onRemoveAttachedFile: () => void;
  onMediaTypeChange: (value: string) => void;
  onRatioChange: (value: string) => void;
  onModelChange: (value: string) => void;
  onBrandChange: (value: string) => void;
  onGenerate: () => void;
}

export function ImageDeckComposerDock({
  sidebarCollapsed,
  prompt,
  mediaType,
  ratio,
  model,
  currentBrand,
  brandOptions,
  attachedFile,
  fileInputRef,
  onPromptChange,
  onEnhancePrompt,
  onAttachFile,
  onRemoveAttachedFile,
  onMediaTypeChange,
  onRatioChange,
  onModelChange,
  onBrandChange,
  onGenerate,
}: ImageDeckComposerDockProps) {
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => onAttachFile(e.target.files?.[0])}
      />

      {/* Mobile Bottom Capsule + Expandable Deck Options Sheet */}
      <MobileDeckComposer
        idPrefix="image-deck"
        optionsOpen={mobileOptionsOpen}
        onToggleOptions={() => setMobileOptionsOpen((open) => !open)}
        onCloseOptions={() => setMobileOptionsOpen(false)}
        optionFields={[
          {
            kind: 'select',
            id: 'image-mobile-opt-engine',
            label: 'AI Engine',
            value: model,
            options: IMAGE_DECK_MODEL_OPTIONS,
            onChange: onModelChange,
          },
          {
            kind: 'select',
            id: 'image-mobile-opt-mode',
            label: 'Visual Mode',
            value: mediaType,
            options: IMAGE_DECK_MEDIA_TYPE_OPTIONS,
            onChange: onMediaTypeChange,
          },
          {
            kind: 'select',
            id: 'image-mobile-opt-ratio',
            label: 'Aspect Ratio',
            value: ratio,
            options: IMAGE_DECK_RATIO_OPTIONS,
            onChange: onRatioChange,
            tabularNums: true,
          },
          {
            kind: 'select',
            id: 'image-mobile-opt-brand',
            label: 'Brand Kit',
            value: currentBrand,
            options: brandOptions,
            onChange: onBrandChange,
          },
        ]}
        quickActions={[
          {
            id: 'image-mobile-attach-btn',
            label: attachedFile ? 'Replace Image' : 'Reference Image',
            icon: <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />,
            onClick: () => fileInputRef.current?.click(),
            variant: 'neutral',
          },
          {
            id: 'image-mobile-enhance-action',
            label: 'Enhance Prompt',
            icon: <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />,
            onClick: onEnhancePrompt,
            variant: 'highlight',
          },
        ]}
        attachedAttachmentBar={
          attachedFile ? (
            <div className="inline-flex self-start items-center gap-1.5 rounded-full bg-pastel-blue/50 border border-light-outline-variant px-2.5 py-0.5 font-body text-label-sm text-light-on-surface">
              <ImageIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[200px]">{attachedFile}</span>
              <button
                type="button"
                onClick={onRemoveAttachedFile}
                aria-label="Remove attached product photo"
                className="hover:text-accent"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          ) : undefined
        }
        prompt={prompt}
        promptPlaceholder="Describe your static ad scene, offer badge, and style..."
        promptAriaLabel="Describe your static image ad or attach a product photo"
        onPromptChange={onPromptChange}
        onGenerate={onGenerate}
        generateAriaLabel="Generate image ads"
        onQuickSparkle={onEnhancePrompt}
        quickSparkleAriaLabel="Enhance prompt"
        summaryText={formatImageDeckSummary({ model, ratio, brand: currentBrand })}
        summaryTestId="image-mobile-deck-summary"
      />

      {/* Desktop & Tablet Floating Composer */}
      <div
        className={`hidden md:flex fixed bottom-4 inset-x-4 z-40 justify-center pointer-events-none transition-[left] duration-200 ${
          sidebarCollapsed ? 'lg:left-[98px] lg:right-6' : 'lg:left-[274px] lg:right-6'
        }`}
      >
        <section
          aria-label="Floating image prompt composer"
          className="pointer-events-auto w-full max-w-[820px] rounded-xl bg-light-surface-card/95 backdrop-blur-md border border-light-outline-variant p-3.5 sm:p-4 shadow-xl flex flex-col gap-3"
        >
          {/* Top Input Row */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach product photo"
                title="Attach product photo"
                className="w-8 h-8 rounded-full bg-light-surface-container border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface shrink-0 transition-colors"
              >
                <Paperclip className="w-4 h-4" aria-hidden="true" />
              </button>
              <input
                id="image-deck-prompt-input"
                type="text"
                value={prompt}
                onChange={(e) => onPromptChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onGenerate();
                  }
                }}
                placeholder="Describe your static image ad or attach a product photo..."
                aria-label="Describe your static image ad or attach a product photo"
                className="w-full min-w-0 border-0 bg-transparent p-1 font-body text-body-sm sm:text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none"
              />
            </div>

            <button
              id="image-deck-ai-enhance"
              type="button"
              onClick={onEnhancePrompt}
              aria-label="Generate with AI"
              className="inline-flex items-center gap-1.5 rounded-full bg-pastel-yellow border border-light-outline-variant px-3 py-1.5 font-body text-label-sm text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314] dark:border-[#FFE27A] hover:bg-pastel-yellow-deep dark:hover:bg-[#FFD23F] shrink-0 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Generate with AI</span>
            </button>
          </div>

          {attachedFile && (
            <div className="inline-flex self-start items-center gap-2 rounded-full bg-pastel-blue/50 border border-light-outline-variant px-3 py-1 font-body text-label-sm text-light-on-surface">
              <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[220px]">{attachedFile}</span>
              <button
                type="button"
                onClick={onRemoveAttachedFile}
                aria-label="Remove attached product photo"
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
                id="image-deck-media-type"
                ariaLabel="Generation mode"
                value={mediaType}
                options={IMAGE_DECK_MEDIA_TYPE_OPTIONS}
                onChange={onMediaTypeChange}
                placement="top"
                compact
                icon={
                  <ImageIcon
                    className="w-3.5 h-3.5 text-light-on-surface-variant"
                    aria-hidden="true"
                  />
                }
                menuMinWidthClass="min-w-[186px]"
              />

              <DeckDropdown
                id="image-deck-ratio"
                ariaLabel="Aspect ratio"
                value={ratio}
                options={IMAGE_DECK_RATIO_OPTIONS}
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
                id="image-deck-model"
                ariaLabel="AI Model"
                value={model}
                options={IMAGE_DECK_MODEL_OPTIONS}
                onChange={onModelChange}
                placement="top"
                compact
                icon={<Sparkles className="w-3.5 h-3.5 text-accent" aria-hidden="true" />}
                menuMinWidthClass="min-w-[188px]"
              />

              <DeckDropdown
                id="image-deck-brand-pill"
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
              id="image-deck-generate-btn"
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

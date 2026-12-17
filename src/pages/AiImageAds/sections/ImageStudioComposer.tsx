import React from 'react';
import {
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Palette,
  Paperclip,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { IMAGE_PROMPT_STARTERS } from '../../../assets/catalog';
import { DeckDropdown, type DeckDropdownOption } from '../../../components/common';

const IMAGE_MODE_OPTIONS: readonly DeckDropdownOption[] = [
  { value: 'Image · Text to Image', label: 'Image', hint: 'Text to image' },
  { value: 'Remix · Image to Image', label: 'Image to Image', hint: 'Reference remix' },
];

const IMAGE_RATIO_OPTIONS: readonly DeckDropdownOption[] = [
  { value: '1:1', label: '1:1', hint: 'Feed square' },
  { value: '4:5', label: '4:5', hint: 'IG portrait' },
  { value: '9:16', label: '9:16', hint: 'Stories & Reels' },
  { value: '2:3', label: '2:3', hint: 'Pinterest pin' },
];

const IMAGE_MODEL_OPTIONS: readonly DeckDropdownOption[] = [
  { value: 'Gemini', label: 'Gemini', hint: 'Fast studio render' },
  { value: 'Gemini Pro', label: 'Gemini Pro', hint: 'High-detail lighting' },
];

interface ImageStudioComposerProps {
  prompt: string;
  expanded: boolean;
  mode: string;
  ratio: string;
  currentBrand: string;
  brandOptions: DeckDropdownOption[];
  model: string;
  attachedFile: string | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onPromptChange: (value: string) => void;
  onToggleExpand: () => void;
  onEnhancePrompt: () => void;
  onAttachFile: (file: File | undefined) => void;
  onRemoveAttachedFile: () => void;
  onModeChange: (value: string) => void;
  onRatioChange: (value: string) => void;
  onBrandChange: (value: string) => void;
  onModelChange: (value: string) => void;
  onGenerate: () => void;
}

export function ImageStudioComposer({
  prompt,
  expanded,
  mode,
  ratio,
  currentBrand,
  brandOptions,
  model,
  attachedFile,
  fileInputRef,
  onPromptChange,
  onToggleExpand,
  onEnhancePrompt,
  onAttachFile,
  onRemoveAttachedFile,
  onModeChange,
  onRatioChange,
  onBrandChange,
  onModelChange,
  onGenerate,
}: ImageStudioComposerProps) {
  return (
    <section
      aria-label="AI Image Ad Deck"
      className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 shadow-sm flex flex-col gap-5"
    >
      {/* Top Row: Attach + Prompt + Generate with AI / Expand */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => onAttachFile(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach product photo"
            title="Attach product photo"
            className="mt-1 w-9 h-9 rounded-full bg-light-surface-container border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface shrink-0 transition-colors"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <div className="flex-1 min-w-0 flex flex-col gap-2">
            <textarea
              id="deck-prompt"
              rows={expanded ? 6 : 3}
              value={prompt}
              onChange={(e) => onPromptChange(e.target.value)}
              placeholder="Describe your image ad..."
              aria-label="Describe your image ad"
              className="w-full border-0 bg-transparent p-1.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none resize-none"
            />
            {attachedFile && (
              <div className="inline-flex self-start items-center gap-2 rounded-full bg-pastel-blue/50 border border-light-outline-variant px-3 py-1 font-body text-label-sm text-light-on-surface">
                <ImageIcon className="w-3.5 h-3.5" />
                <span className="truncate max-w-[220px]">{attachedFile}</span>
                <button
                  type="button"
                  onClick={onRemoveAttachedFile}
                  aria-label="Remove attached product photo"
                  className="hover:text-accent"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            id="enhance-prompt-btn"
            type="button"
            onClick={onEnhancePrompt}
            className="inline-flex items-center gap-1.5 rounded-full bg-pastel-yellow border border-light-outline-variant px-3.5 py-2 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow-deep transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Generate with AI</span>
          </button>
          <button
            id="expand-deck-btn"
            type="button"
            onClick={onToggleExpand}
            aria-label={expanded ? 'Collapse prompt editor' : 'Expand prompt editor'}
            className="w-9 h-9 rounded-full bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface transition-colors"
          >
            {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Quick Prompt Starters */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-body text-label-sm text-light-outline">Try:</span>
        {IMAGE_PROMPT_STARTERS.map((starter) => (
          <button
            key={starter.label}
            type="button"
            onClick={() => onPromptChange(starter.sample)}
            className="prompt-chip rounded-full bg-light-surface-container px-3 py-1 font-body text-label-sm text-light-on-surface-variant hover:text-light-on-surface hover:bg-pastel-yellow/60 transition-colors"
          >
            {starter.label}
          </button>
        ))}
      </div>

      {/* Bottom AI Deck Controls */}
      <div className="pt-4 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <DeckDropdown
            id="deck-mode"
            ariaLabel="Generation mode"
            value={mode}
            options={IMAGE_MODE_OPTIONS}
            onChange={onModeChange}
            icon={
              <ImageIcon className="w-4 h-4 text-light-on-surface-variant" aria-hidden="true" />
            }
            menuMinWidthClass="min-w-[200px]"
          />

          <DeckDropdown
            id="deck-ratio"
            ariaLabel="Aspect ratio"
            value={ratio}
            options={IMAGE_RATIO_OPTIONS}
            onChange={onRatioChange}
            tabularNums
            icon={<Square className="w-4 h-4 text-light-on-surface-variant" aria-hidden="true" />}
            menuMinWidthClass="min-w-[176px]"
          />

          <DeckDropdown
            id="deck-brand-btn"
            ariaLabel="Brand Kit"
            value={currentBrand}
            options={brandOptions}
            onChange={onBrandChange}
            prefix="Brand: "
            variant="brand"
            icon={<Palette className="w-4 h-4 text-light-on-surface" aria-hidden="true" />}
            menuMinWidthClass="min-w-[204px]"
          />

          <DeckDropdown
            id="deck-model"
            ariaLabel="AI Model"
            value={model}
            options={IMAGE_MODEL_OPTIONS}
            onChange={onModelChange}
            icon={<Sparkles className="w-4 h-4 text-accent" aria-hidden="true" />}
            menuMinWidthClass="min-w-[196px]"
          />
        </div>

        <button
          id="deck-generate-btn"
          type="button"
          onClick={onGenerate}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-body text-label-lg transition-transform duration-state-change hover:-translate-y-0.5 shrink-0"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>Generate</span>
        </button>
      </div>
    </section>
  );
}

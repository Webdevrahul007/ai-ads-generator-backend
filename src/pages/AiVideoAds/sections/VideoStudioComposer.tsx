import React from 'react';
import {
  Clock,
  Film,
  Maximize2,
  Minimize2,
  Palette,
  Paperclip,
  RectangleVertical,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import { VIDEO_PROMPT_STARTERS } from '../../../assets/catalog';
import { DeckDropdown, type DeckDropdownOption } from '../../../components/common';

const VIDEO_MODE_OPTIONS: readonly DeckDropdownOption[] = [
  { value: 'Text to Video', label: 'Text to Video', hint: 'Prompt or script' },
  { value: 'Image to Video', label: 'Image to Video', hint: 'Animate product photo' },
  { value: 'Video to Video', label: 'Video to Video', hint: 'Restyle reference clip' },
];

const VIDEO_RATIO_OPTIONS: readonly DeckDropdownOption[] = [
  { value: '9:16', label: '9:16', hint: 'TikTok & Reels' },
  { value: '16:9', label: '16:9', hint: 'YouTube landscape' },
  { value: '1:1', label: '1:1', hint: 'Meta square' },
];

const VIDEO_DURATION_OPTIONS: readonly DeckDropdownOption[] = [
  { value: '6s', label: '6s', hint: 'Bumper hook' },
  { value: '15s', label: '15s', hint: 'Paid social cut' },
  { value: '30s', label: '30s', hint: 'Full story arc' },
];

const VIDEO_MODEL_OPTIONS: readonly DeckDropdownOption[] = [
  { value: 'Veo', label: 'Veo', hint: 'Cinematic motion' },
  { value: 'Gemini', label: 'Gemini', hint: 'Rapid ad drafts' },
];

interface VideoStudioComposerProps {
  prompt: string;
  expanded: boolean;
  mode: string;
  ratio: string;
  duration: string;
  currentBrand: string;
  brandOptions: DeckDropdownOption[];
  model: string;
  attachedClip: string | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onPromptChange: (value: string) => void;
  onToggleExpand: () => void;
  onEnhancePrompt: () => void;
  onAttachFile: (file: File | undefined) => void;
  onRemoveAttachedClip: () => void;
  onModeChange: (value: string) => void;
  onRatioChange: (value: string) => void;
  onDurationChange: (value: string) => void;
  onBrandChange: (value: string) => void;
  onModelChange: (value: string) => void;
  onGenerate: () => void;
}

export function VideoStudioComposer({
  prompt,
  expanded,
  mode,
  ratio,
  duration,
  currentBrand,
  brandOptions,
  model,
  attachedClip,
  fileInputRef,
  onPromptChange,
  onToggleExpand,
  onEnhancePrompt,
  onAttachFile,
  onRemoveAttachedClip,
  onModeChange,
  onRatioChange,
  onDurationChange,
  onBrandChange,
  onModelChange,
  onGenerate,
}: VideoStudioComposerProps) {
  return (
    <section
      aria-label="AI Video Ad Deck"
      className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 shadow-sm flex flex-col gap-5"
    >
      {/* Top Row: Attach + Script/Prompt + Generate with AI / Expand */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,image/*"
            className="hidden"
            onChange={(e) => onAttachFile(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach reference clip or product photo"
            title="Attach reference clip or product photo"
            className="mt-1 w-9 h-9 rounded-full bg-light-surface-container border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface shrink-0 transition-colors"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <div className="flex-1 min-w-0 flex flex-col gap-2">
            <textarea
              id="video-deck-prompt"
              rows={expanded ? 6 : 3}
              value={prompt}
              onChange={(e) => onPromptChange(e.target.value)}
              placeholder="Describe your video ad or paste a script..."
              aria-label="Describe your video ad or paste a script"
              className="w-full border-0 bg-transparent p-1.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none resize-none"
            />
            {attachedClip && (
              <div className="inline-flex self-start items-center gap-2 rounded-full bg-pastel-blue/50 border border-light-outline-variant px-3 py-1 font-body text-label-sm text-light-on-surface">
                <Video className="w-3.5 h-3.5" />
                <span className="truncate max-w-[220px]">{attachedClip}</span>
                <button
                  type="button"
                  onClick={onRemoveAttachedClip}
                  aria-label="Remove attached reference clip"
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
            id="enhance-video-prompt-btn"
            type="button"
            onClick={onEnhancePrompt}
            className="inline-flex items-center gap-1.5 rounded-full bg-pastel-yellow border border-light-outline-variant px-3.5 py-2 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow-deep transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Generate with AI</span>
          </button>
          <button
            id="expand-video-deck-btn"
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
        {VIDEO_PROMPT_STARTERS.map((starter) => (
          <button
            key={starter.label}
            type="button"
            onClick={() => onPromptChange(starter.sample)}
            className="video-prompt-chip rounded-full bg-light-surface-container px-3 py-1 font-body text-label-sm text-light-on-surface-variant hover:text-light-on-surface hover:bg-pastel-yellow/60 transition-colors"
          >
            {starter.label}
          </button>
        ))}
      </div>

      {/* Bottom Video AI Deck Controls */}
      <div className="pt-4 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <DeckDropdown
            id="video-deck-mode"
            ariaLabel="Video generation mode"
            value={mode}
            options={VIDEO_MODE_OPTIONS}
            onChange={onModeChange}
            icon={<Video className="w-4 h-4 text-light-on-surface-variant" aria-hidden="true" />}
            menuMinWidthClass="min-w-[210px]"
          />

          <DeckDropdown
            id="video-deck-ratio"
            ariaLabel="Aspect ratio"
            value={ratio}
            options={VIDEO_RATIO_OPTIONS}
            onChange={onRatioChange}
            tabularNums
            icon={
              <RectangleVertical
                className="w-4 h-4 text-light-on-surface-variant"
                aria-hidden="true"
              />
            }
            menuMinWidthClass="min-w-[180px]"
          />

          <DeckDropdown
            id="video-deck-duration"
            ariaLabel="Video duration"
            value={duration}
            options={VIDEO_DURATION_OPTIONS}
            onChange={onDurationChange}
            tabularNums
            icon={<Clock className="w-4 h-4 text-light-on-surface-variant" aria-hidden="true" />}
            menuMinWidthClass="min-w-[172px]"
          />

          <DeckDropdown
            id="video-deck-brand-btn"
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
            id="video-deck-model"
            ariaLabel="AI Video Model"
            value={model}
            options={VIDEO_MODEL_OPTIONS}
            onChange={onModelChange}
            icon={<Sparkles className="w-4 h-4 text-accent" aria-hidden="true" />}
            menuMinWidthClass="min-w-[188px]"
          />
        </div>

        <button
          id="video-deck-generate-btn"
          type="button"
          onClick={onGenerate}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-body text-label-lg transition-transform duration-state-change hover:-translate-y-0.5 shrink-0"
        >
          <Film className="w-4 h-4" aria-hidden="true" />
          <span>Generate</span>
        </button>
      </div>
    </section>
  );
}

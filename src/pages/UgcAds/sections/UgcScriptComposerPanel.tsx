import { useRef } from 'react';
import { AudioLines, Captions, Mic, Palette, Smartphone, Sparkles } from 'lucide-react';
import { DeckDropdown, type DeckDropdownOption } from '../../../components/common';
import type { BrandKit, UgcDraftState } from '../../../types';
import {
  clampUgcScript,
  formatScriptCounter,
  MAX_UGC_SCRIPT_LENGTH,
  SAMPLE_UGC_HOOK,
} from '../../../utils';

const UGC_RATIO_OPTIONS: readonly DeckDropdownOption[] = [
  { value: '9:16', label: '9:16', hint: 'TikTok & Reels' },
  { value: '16:9', label: '16:9', hint: 'YouTube landscape' },
  { value: '1:1', label: '1:1', hint: 'Meta square' },
];

const UGC_VOICE_OPTIONS: readonly DeckDropdownOption[] = [
  { value: 'Hanna · Warm', label: 'Hanna · Warm', hint: 'Lifestyle host' },
  { value: 'Marcus · Crisp', label: 'Marcus · Crisp', hint: 'Tech reviewer' },
  { value: 'Priya · Friendly', label: 'Priya · Friendly', hint: 'Skincare founder' },
];

interface UgcScriptComposerPanelProps {
  ugcDraft: UgcDraftState;
  brandKits: BrandKit[];
  onUpdateDraft: (patch: Partial<UgcDraftState>) => void;
  onAudioFileChange: (file: File | undefined) => void;
  onGenerate: () => void;
}

export function UgcScriptComposerPanel({
  ugcDraft,
  brandKits,
  onUpdateDraft,
  onAudioFileChange,
  onGenerate,
}: UgcScriptComposerPanelProps) {
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <section
      aria-label="Script and audio controls"
      className="lg:col-span-7 xl:col-span-8 rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-5"
    >
      {/* Segmented Tabs: Text Script | Audio Upload */}
      <div className="grid grid-cols-2 rounded-full bg-light-surface-container p-1 gap-1">
        <button
          id="tab-text-script"
          type="button"
          aria-pressed={ugcDraft.inputMode === 'text'}
          onClick={() => onUpdateDraft({ inputMode: 'text' })}
          className={`rounded-full py-2 font-body text-label-md transition-colors ${
            ugcDraft.inputMode === 'text'
              ? 'bg-light-surface-card border border-light-outline-variant text-light-on-surface shadow-sm'
              : 'text-light-on-surface-variant hover:text-light-on-surface'
          }`}
        >
          Text Script
        </button>
        <button
          id="tab-audio-upload"
          type="button"
          aria-pressed={ugcDraft.inputMode === 'audio'}
          onClick={() => onUpdateDraft({ inputMode: 'audio' })}
          className={`rounded-full py-2 font-body text-label-md transition-colors ${
            ugcDraft.inputMode === 'audio'
              ? 'bg-light-surface-card border border-light-outline-variant text-light-on-surface shadow-sm'
              : 'text-light-on-surface-variant hover:text-light-on-surface'
          }`}
        >
          Audio Upload
        </button>
      </div>

      {/* Text Script Panel */}
      {ugcDraft.inputMode === 'text' ? (
        <div id="panel-text-script" className="flex-1 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="ugc-script-input"
              className="font-headline text-label-lg text-light-on-surface"
            >
              Enter the Script
            </label>
            <div className="flex items-center gap-3">
              <button
                id="sample-hook-btn"
                type="button"
                onClick={() => onUpdateDraft({ script: clampUgcScript(SAMPLE_UGC_HOOK) })}
                className="rounded-full bg-pastel-yellow px-3 py-1 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow-deep transition-colors"
              >
                Insert sample hook
              </button>
              <span
                id="script-char-count"
                className="font-body text-label-sm text-light-on-surface-variant tabular-nums"
              >
                {formatScriptCounter(ugcDraft.script)}
              </span>
            </div>
          </div>
          <textarea
            id="ugc-script-input"
            rows={8}
            maxLength={MAX_UGC_SCRIPT_LENGTH}
            value={ugcDraft.script}
            onChange={(e) => onUpdateDraft({ script: clampUgcScript(e.target.value) })}
            placeholder="Type or paste your script here ..."
            className="flex-1 w-full rounded-lg bg-light-surface border border-light-outline-variant p-4 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none resize-none"
          />
        </div>
      ) : (
        /* Audio Upload Panel */
        <div
          id="panel-audio-upload"
          className="flex-1 rounded-lg border border-dashed border-light-outline bg-light-surface p-8 flex flex-col items-center justify-center text-center gap-3"
        >
          <span className="w-12 h-12 rounded-full bg-pastel-blue flex items-center justify-center text-light-on-surface">
            <AudioLines className="w-6 h-6" aria-hidden="true" />
          </span>
          <h3 className="font-headline text-headline-sm text-light-on-surface">
            {ugcDraft.audioFileName
              ? `Ready: ${ugcDraft.audioFileName}`
              : 'Drop your voiceover MP3 or WAV'}
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant max-w-sm">
            Upload a 5s–60s recording and AdCrex will lip-sync your selected AI actor automatically.
          </p>
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/mpeg,audio/wav,audio/*"
            className="hidden"
            onChange={(e) => onAudioFileChange(e.target.files?.[0])}
          />
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              className="rounded-full bg-light-surface-container border border-light-outline-variant px-5 py-2 font-body text-label-md text-light-on-surface hover:bg-pastel-yellow transition-colors"
            >
              {ugcDraft.audioFileName ? 'Replace Audio File' : 'Select Audio File'}
            </button>
            {ugcDraft.audioFileName && (
              <button
                type="button"
                onClick={() => onUpdateDraft({ audioFileName: null })}
                className="rounded-full px-3 py-2 font-body text-label-sm text-light-on-surface-variant hover:text-light-on-surface"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Controls Row */}
      <div className="pt-4 border-t border-light-outline-variant flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Ratio */}
          <DeckDropdown
            id="ugc-ratio-select"
            ariaLabel="Aspect ratio"
            value={ugcDraft.ratio}
            options={UGC_RATIO_OPTIONS}
            onChange={(val) => onUpdateDraft({ ratio: val as '9:16' | '16:9' | '1:1' })}
            compact
            tabularNums
            icon={
              <Smartphone
                className="w-3.5 h-3.5 text-light-on-surface-variant"
                aria-hidden="true"
              />
            }
            menuMinWidthClass="min-w-[176px]"
          />

          {/* Brand Kit */}
          <DeckDropdown
            id="ugc-brand-select"
            ariaLabel="Brand Kit"
            value={ugcDraft.brandKit}
            options={brandKits.map((kit) => ({
              value: kit.name,
              label: kit.name,
              hint: kit.industry,
            }))}
            onChange={(val) => onUpdateDraft({ brandKit: val })}
            compact
            variant="brand"
            icon={<Palette className="w-3.5 h-3.5 text-light-on-surface" aria-hidden="true" />}
            menuMinWidthClass="min-w-[196px]"
          />

          {/* Voice */}
          <DeckDropdown
            id="ugc-voice-select"
            ariaLabel="Choose Voice"
            value={ugcDraft.voice}
            options={UGC_VOICE_OPTIONS}
            onChange={(val) => onUpdateDraft({ voice: val })}
            compact
            icon={
              <Mic className="w-3.5 h-3.5 text-light-on-surface-variant" aria-hidden="true" />
            }
            menuMinWidthClass="min-w-[196px]"
          />

          {/* Captions Toggle */}
          <button
            id="captions-toggle-btn"
            type="button"
            aria-pressed={ugcDraft.captionsOn}
            onClick={() => onUpdateDraft({ captionsOn: !ugcDraft.captionsOn })}
            className={`inline-flex items-center gap-1.5 rounded-full border border-light-outline-variant px-3 py-1.5 font-body text-label-sm sm:text-label-md whitespace-nowrap transition-colors ${
              ugcDraft.captionsOn
                ? 'bg-pastel-yellow text-light-on-surface'
                : 'bg-light-surface text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <Captions className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span id="captions-label">
              {ugcDraft.captionsOn ? 'Captions ON' : 'Captions OFF'}
            </span>
          </button>
        </div>

        <button
          id="ugc-generate-btn"
          type="button"
          onClick={onGenerate}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md whitespace-nowrap transition-transform duration-state-change hover:-translate-y-0.5 shrink-0"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>Generate</span>
        </button>
      </div>
    </section>
  );
}

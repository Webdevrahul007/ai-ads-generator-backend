import { useState } from 'react';
import {
  FileText,
  Link2,
  ListOrdered,
  Palette,
  PenLine,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  DeckDropdown,
  MobileDeckComposer,
  type DeckDropdownOption,
} from '../../../components/common';
import type {
  SeoSearchIntent,
  SeoWordCountOption,
  SeoWritingTone,
} from '../../../types';
import {
  formatSeoDeckSummary,
  SEO_INTENT_OPTIONS,
  SEO_TONE_OPTIONS,
  SEO_WORD_COUNT_OPTIONS,
} from '../../../utils';

interface SeoBlogComposerDockProps {
  sidebarCollapsed: boolean;
  prompt: string;
  onPromptChange: (value: string) => void;
  sourceUrl: string;
  onSourceUrlChange: (value: string) => void;
  tone: SeoWritingTone;
  onToneChange: (value: SeoWritingTone) => void;
  wordCount: SeoWordCountOption;
  onWordCountChange: (value: SeoWordCountOption) => void;
  intent: SeoSearchIntent;
  onIntentChange: (value: SeoSearchIntent) => void;
  brand: string;
  brandOptions: readonly DeckDropdownOption[];
  onBrandChange: (value: string) => void;
  isGenerating: boolean;
  onSuggestKeywords: () => void;
  onGenerate: () => void;
}

export function SeoBlogComposerDock({
  sidebarCollapsed,
  prompt,
  onPromptChange,
  sourceUrl,
  onSourceUrlChange,
  tone,
  onToneChange,
  wordCount,
  onWordCountChange,
  intent,
  onIntentChange,
  brand,
  brandOptions,
  onBrandChange,
  isGenerating,
  onSuggestKeywords,
  onGenerate,
}: SeoBlogComposerDockProps) {
  const [urlTrayOpen, setUrlTrayOpen] = useState(false);
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);

  return (
    <>
      {/* Mobile Bottom Capsule + Expandable Deck Options Sheet */}
      <MobileDeckComposer
        idPrefix="seo-deck"
        optionsOpen={mobileOptionsOpen}
        onToggleOptions={() => setMobileOptionsOpen((open) => !open)}
        onCloseOptions={() => setMobileOptionsOpen(false)}
        optionFields={[
          {
            kind: 'select',
            id: 'seo-mobile-opt-tone',
            label: 'Writing Tone',
            value: tone,
            options: SEO_TONE_OPTIONS,
            onChange: (value) => onToneChange(value as SeoWritingTone),
          },
          {
            kind: 'select',
            id: 'seo-mobile-opt-wordcount',
            label: 'Word Count',
            value: wordCount,
            options: SEO_WORD_COUNT_OPTIONS,
            onChange: (value) => onWordCountChange(value as SeoWordCountOption),
            tabularNums: true,
          },
          {
            kind: 'select',
            id: 'seo-mobile-opt-intent',
            label: 'Search Intent',
            value: intent,
            options: SEO_INTENT_OPTIONS,
            onChange: (value) => onIntentChange(value as SeoSearchIntent),
          },
          {
            kind: 'select',
            id: 'seo-mobile-opt-brand',
            label: 'Brand Kit',
            value: brand,
            options: brandOptions,
            onChange: onBrandChange,
          },
        ]}
        extraSheetContent={
          <label className="col-span-2 flex flex-col gap-1">
            <span className="font-body text-label-sm text-light-on-surface-variant">
              Product / Source URL (Optional)
            </span>
            <input
              id="seo-mobile-opt-source-url"
              type="url"
              value={sourceUrl}
              onChange={(event) => onSourceUrlChange(event.target.value)}
              placeholder="Paste product or collection URL..."
              aria-label="Product or collection source URL"
              className="w-full rounded-lg bg-light-surface border border-light-outline-variant px-2.5 py-2 font-body text-label-sm text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-0"
            />
          </label>
        }
        quickActions={[
          {
            id: 'seo-mobile-url-btn',
            label: sourceUrl ? 'Clear URL' : 'Attach URL',
            icon: <Link2 className="w-3.5 h-3.5" aria-hidden="true" />,
            onClick: () => {
              if (sourceUrl) {
                onSourceUrlChange('');
              } else {
                document.getElementById('seo-mobile-opt-source-url')?.focus();
              }
            },
            variant: 'neutral',
          },
          {
            id: 'seo-mobile-keywords-btn',
            label: 'Suggest Keywords',
            icon: <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />,
            onClick: onSuggestKeywords,
            variant: 'highlight',
          },
        ]}
        attachedAttachmentBar={
          sourceUrl ? (
            <div className="inline-flex self-start items-center gap-1.5 rounded-full bg-pastel-blue/50 border border-light-outline-variant px-2.5 py-0.5 font-body text-label-sm text-light-on-surface max-w-full">
              <Link2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[220px]">{sourceUrl}</span>
              <button
                type="button"
                onClick={() => onSourceUrlChange('')}
                aria-label="Remove attached URL"
                className="hover:text-accent shrink-0"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          ) : undefined
        }
        prompt={prompt}
        promptPlaceholder="Enter blog topic, target keyword, or product URL..."
        promptAriaLabel="Enter blog topic, target keyword, or product URL"
        onPromptChange={onPromptChange}
        onGenerate={onGenerate}
        generateAriaLabel="Generate SEO blog post"
        isGenerating={isGenerating}
        onQuickSparkle={onSuggestKeywords}
        quickSparkleAriaLabel="Suggest SEO keywords"
        summaryText={formatSeoDeckSummary({ tone, wordCount, brand })}
        summaryTestId="seo-mobile-deck-summary"
      />

      {/* Desktop & Tablet Floating Composer */}
      <div
        className={`hidden md:flex fixed bottom-4 inset-x-4 z-30 justify-center pointer-events-none transition-[left] duration-200 ${
          sidebarCollapsed ? 'lg:left-[98px] lg:right-6' : 'lg:left-[264px] lg:right-6'
        }`}
      >
        <div className="pointer-events-auto w-full max-w-[840px] rounded-xl bg-light-surface-card/95 backdrop-blur-md border border-light-outline-variant p-3.5 sm:p-4 shadow-xl flex flex-col gap-3">
          {urlTrayOpen && (
            <div className="flex items-center gap-2 rounded-full bg-light-surface-container border border-light-outline-variant px-3 py-1.5">
              <Link2 className="w-3.5 h-3.5 text-light-on-surface-variant shrink-0" aria-hidden="true" />
              <input
                id="seo-deck-source-url"
                type="url"
                value={sourceUrl}
                onChange={(event) => onSourceUrlChange(event.target.value)}
                placeholder="Paste product or collection URL to ground SEO copy..."
                aria-label="Product or brief URL"
                className="w-full border-0 bg-transparent p-0.5 font-body text-body-sm text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-0"
              />
              <button
                type="button"
                onClick={() => {
                  onSourceUrlChange('');
                  setUrlTrayOpen(false);
                }}
                aria-label="Close URL input"
                className="w-6 h-6 rounded-full flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Top Input Row */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <button
                id="seo-deck-attach-url-btn"
                type="button"
                onClick={() => setUrlTrayOpen((open) => !open)}
                aria-label="Attach product URL or brief"
                aria-pressed={urlTrayOpen || Boolean(sourceUrl)}
                title="Attach product URL"
                className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                  urlTrayOpen || sourceUrl
                    ? 'bg-pastel-yellow border-light-primary text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314]'
                    : 'bg-light-surface-container border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface hover:bg-pastel-yellow dark:hover:text-[#131314]'
                }`}
              >
                <Link2 className="w-4 h-4" aria-hidden="true" />
              </button>

              <input
                id="seo-deck-prompt"
                type="text"
                value={prompt}
                onChange={(event) => onPromptChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !isGenerating) {
                    event.preventDefault();
                    onGenerate();
                  }
                }}
                placeholder="Enter blog topic, target keyword, or product URL..."
                aria-label="Enter blog topic, target keyword, or product URL"
                className="w-full border-0 bg-transparent p-1 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-0"
              />
            </div>

            <button
              id="seo-deck-enhance"
              type="button"
              onClick={onSuggestKeywords}
              className="inline-flex items-center gap-1.5 rounded-full bg-pastel-yellow border border-light-outline-variant px-3 py-1.5 font-body text-label-sm text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314] dark:border-[#FFE27A] hover:bg-pastel-yellow-deep dark:hover:bg-[#FFD23F] shrink-0 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Suggest Keywords</span>
            </button>
          </div>

          {/* Bottom Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <DeckDropdown
                id="seo-deck-tone-select"
                ariaLabel="Writing tone"
                value={tone}
                options={SEO_TONE_OPTIONS}
                onChange={(value) => onToneChange(value as SeoWritingTone)}
                placement="top"
                compact
                menuMinWidthClass="min-w-[200px]"
                icon={<PenLine className="w-3.5 h-3.5 text-light-on-surface-variant" aria-hidden="true" />}
              />

              <DeckDropdown
                id="seo-deck-wordcount-select"
                ariaLabel="Word count"
                value={wordCount}
                options={SEO_WORD_COUNT_OPTIONS}
                onChange={(value) => onWordCountChange(value as SeoWordCountOption)}
                placement="top"
                compact
                tabularNums
                menuMinWidthClass="min-w-[180px]"
                icon={<ListOrdered className="w-3.5 h-3.5 text-light-on-surface-variant" aria-hidden="true" />}
              />

              <DeckDropdown
                id="seo-deck-intent-select"
                ariaLabel="Search intent"
                value={intent}
                options={SEO_INTENT_OPTIONS}
                onChange={(value) => onIntentChange(value as SeoSearchIntent)}
                placement="top"
                compact
                menuMinWidthClass="min-w-[196px]"
                icon={<TrendingUp className="w-3.5 h-3.5 text-light-on-surface-variant" aria-hidden="true" />}
              />

              <DeckDropdown
                id="seo-deck-brand-pill"
                ariaLabel="Brand kit"
                value={brand}
                options={brandOptions}
                onChange={onBrandChange}
                variant="brand"
                placement="top"
                compact
                menuMinWidthClass="min-w-[176px]"
                icon={<Palette className="w-3.5 h-3.5" aria-hidden="true" />}
              />
            </div>

            <button
              id="seo-deck-generate-btn"
              type="button"
              disabled={isGenerating}
              onClick={onGenerate}
              className="inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md hover:-translate-y-0.5 transition-transform shrink-0 disabled:opacity-75 disabled:hover:translate-y-0"
            >
              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span id="seo-deck-generate-label">
                {isGenerating ? 'Writing 6 SEO Posts...' : 'Generate Posts'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

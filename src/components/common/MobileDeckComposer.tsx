import React, { useEffect } from 'react';
import { ArrowUp, Loader2, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import type { DeckDropdownOption } from './DeckDropdown';

export interface MobileDeckSelectField {
  id: string;
  label: string;
  value: string;
  options: readonly DeckDropdownOption[];
  onChange: (value: string) => void;
  tabularNums?: boolean;
  fullWidth?: boolean;
}

export interface MobileDeckButtonField {
  id: string;
  label: string;
  displayValue: string;
  onClick: () => void;
  icon?: React.ReactNode;
  fullWidth?: boolean;
}

export type MobileDeckOptionField =
  | ({ kind: 'select' } & MobileDeckSelectField)
  | ({ kind: 'button' } & MobileDeckButtonField);

export interface MobileDeckQuickAction {
  id?: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  variant?: 'neutral' | 'highlight';
  ariaPressed?: boolean;
}

export interface MobileDeckComposerProps {
  /** Base ID prefix so multiple decks have distinct accessible IDs */
  idPrefix: string;
  optionsOpen: boolean;
  onToggleOptions: () => void;
  onCloseOptions: () => void;
  sheetTitle?: string;
  optionFields: readonly MobileDeckOptionField[];
  extraSheetContent?: React.ReactNode;
  quickActions?: readonly MobileDeckQuickAction[];
  /** Custom row-1 input/content when not using default text prompt (e.g. UGC audio player) */
  customInputRow?: React.ReactNode;
  prompt?: string;
  promptPlaceholder?: string;
  promptAriaLabel?: string;
  onPromptChange?: (value: string) => void;
  onGenerate: () => void;
  generateAriaLabel: string;
  isGenerating?: boolean;
  onQuickSparkle: () => void;
  quickSparkleAriaLabel: string;
  summaryText: string;
  summaryTestId?: string;
  attachedAttachmentBar?: React.ReactNode;
}

export function MobileDeckComposer({
  idPrefix,
  optionsOpen,
  onToggleOptions,
  onCloseOptions,
  sheetTitle = 'Deck Generation Options',
  optionFields,
  extraSheetContent,
  quickActions,
  customInputRow,
  prompt = '',
  promptPlaceholder = 'Describe your ad concept...',
  promptAriaLabel = 'Prompt input',
  onPromptChange,
  onGenerate,
  generateAriaLabel,
  isGenerating = false,
  onQuickSparkle,
  quickSparkleAriaLabel,
  summaryText,
  summaryTestId,
  attachedAttachmentBar,
}: MobileDeckComposerProps) {
  useEffect(() => {
    if (!optionsOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseOptions();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [optionsOpen, onCloseOptions]);

  return (
    <div className="md:hidden">
      {/* Dimmed Backdrop Scrim */}
      {optionsOpen && (
        <div
          className="fixed inset-0 bg-black/35 z-30"
          aria-hidden="true"
          onClick={onCloseOptions}
        />
      )}

      {/* Open Deck Options Sheet + Fixed Bottom Composer */}
      <div className="fixed bottom-3 inset-x-3 z-[35] pointer-events-none">
        {optionsOpen && (
          <section
            id={`${idPrefix}-options-sheet`}
            role="dialog"
            aria-modal="false"
            aria-label={sheetTitle}
            className="pointer-events-auto mb-2.5 rounded-xl bg-light-surface-card border border-light-outline-variant p-4 shadow-xl flex flex-col gap-3.5 max-h-[65vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <SlidersHorizontal className="w-5 h-5 text-accent shrink-0" aria-hidden="true" />
                <h2 className="font-headline text-headline-sm text-light-on-surface truncate">
                  {sheetTitle}
                </h2>
              </div>
              <button
                id={`${idPrefix}-options-close`}
                type="button"
                onClick={onCloseOptions}
                aria-label="Close options"
                className="w-8 h-8 rounded-full bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* 2-Column Options Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              {optionFields.map((field) => {
                if (field.kind === 'button') {
                  return (
                    <div
                      key={field.id}
                      className={`flex flex-col gap-1 ${field.fullWidth ? 'col-span-2' : ''}`}
                    >
                      <span className="font-body text-label-sm text-light-on-surface-variant">
                        {field.label}
                      </span>
                      <button
                        id={field.id}
                        type="button"
                        onClick={field.onClick}
                        className="w-full rounded-lg bg-light-surface border border-light-outline-variant px-2.5 py-2 font-body text-label-sm text-light-on-surface flex items-center justify-between gap-1.5 text-left hover:bg-light-surface-container transition-colors"
                      >
                        <span className="truncate">{field.displayValue}</span>
                        {field.icon && <span className="shrink-0">{field.icon}</span>}
                      </button>
                    </div>
                  );
                }

                return (
                  <label
                    key={field.id}
                    className={`flex flex-col gap-1 ${field.fullWidth ? 'col-span-2' : ''}`}
                  >
                    <span className="font-body text-label-sm text-light-on-surface-variant">
                      {field.label}
                    </span>
                    <select
                      id={field.id}
                      aria-label={field.label}
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value)}
                      className={`w-full rounded-lg bg-light-surface border border-light-outline-variant px-2.5 py-2 font-body text-label-sm text-light-on-surface focus:outline-none focus:ring-0 ${
                        field.tabularNums ? 'tabular-nums' : ''
                      }`}
                    >
                      {field.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}

              {extraSheetContent}
            </div>

            {/* Quick Actions */}
            {quickActions && quickActions.length > 0 && (
              <div className="flex items-center gap-2 pt-2.5 border-t border-light-outline-variant">
                {quickActions.map((action) => (
                  <button
                    key={action.id ?? action.label}
                    id={action.id}
                    type="button"
                    aria-pressed={action.ariaPressed}
                    onClick={action.onClick}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-full border px-3 py-2 font-body text-label-sm transition-colors min-w-0 ${
                      action.variant === 'highlight'
                        ? 'bg-pastel-yellow border-light-outline-variant text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314] dark:border-[#FFE27A]'
                        : 'bg-light-surface-container border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-high'
                    }`}
                  >
                    <span className="shrink-0">{action.icon}</span>
                    <span className="truncate">{action.label}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Fixed Bottom 2-Row Composer Capsule */}
        <section
          aria-label="Mobile prompt composer"
          className="pointer-events-auto w-full rounded-xl bg-light-surface-card border border-light-outline-variant px-3 py-2.5 shadow-xl flex flex-col gap-2"
        >
          {attachedAttachmentBar}

          <div className="flex items-center gap-2">
            {customInputRow ?? (
              <input
                id={`${idPrefix}-mobile-prompt`}
                type="text"
                value={prompt}
                onChange={(e) => onPromptChange?.(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isGenerating) {
                    e.preventDefault();
                    onGenerate();
                  }
                }}
                placeholder={promptPlaceholder}
                aria-label={promptAriaLabel}
                className="flex-1 min-w-0 border-0 bg-transparent px-1 py-1 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:ring-0"
              />
            )}

            <button
              id={`${idPrefix}-mobile-generate-btn`}
              type="button"
              disabled={isGenerating}
              onClick={onGenerate}
              aria-label={generateAriaLabel}
              className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity disabled:opacity-65"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowUp className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              id={`${idPrefix}-mobile-options-btn`}
              type="button"
              aria-expanded={optionsOpen}
              aria-controls={`${idPrefix}-options-sheet`}
              onClick={onToggleOptions}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-body text-label-sm shrink-0 transition-colors ${
                optionsOpen
                  ? 'bg-pastel-yellow border border-light-primary text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314] dark:border-[#FFE27A]'
                  : 'bg-light-surface-container border border-light-outline-variant text-light-on-surface'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Options</span>
            </button>

            <button
              id={`${idPrefix}-mobile-enhance-btn`}
              type="button"
              onClick={onQuickSparkle}
              aria-label={quickSparkleAriaLabel}
              className="w-7 h-7 rounded-full bg-light-surface-container border border-light-outline-variant flex items-center justify-center text-light-on-surface hover:bg-pastel-yellow dark:hover:text-[#131314] transition-colors shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <div className="inline-flex items-center gap-1 rounded-full bg-pastel-blue/60 px-2.5 py-1 font-body text-label-sm text-light-on-surface truncate min-w-0">
              <span data-testid={summaryTestId} className="truncate">
                {summaryText}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

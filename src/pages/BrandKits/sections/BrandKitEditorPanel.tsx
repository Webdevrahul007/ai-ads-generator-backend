import React from 'react';
import type { BrandKit } from '../../../assets/catalog';

interface BrandKitEditorPanelProps {
  activeKit: BrandKit;
  svgInputRef: React.RefObject<HTMLInputElement | null>;
  primaryColor: string;
  secondaryColor: string;
  badgeTint: string;
  canvasColor: string;
  font: string;
  voiceTone: string;
  guidelines: string;
  onUploadSvg: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onPrimaryColorChange: (value: string) => void;
  onSecondaryColorChange: (value: string) => void;
  onBadgeTintChange: (value: string) => void;
  onCanvasColorChange: (value: string) => void;
  onFontChange: (value: string) => void;
  onVoiceToneChange: (value: string) => void;
  onGuidelinesChange: (value: string) => void;
}

export function BrandKitEditorPanel({
  activeKit,
  svgInputRef,
  primaryColor,
  secondaryColor,
  badgeTint,
  canvasColor,
  font,
  voiceTone,
  guidelines,
  onUploadSvg,
  onPrimaryColorChange,
  onSecondaryColorChange,
  onBadgeTintChange,
  onCanvasColorChange,
  onFontChange,
  onVoiceToneChange,
  onGuidelinesChange,
}: BrandKitEditorPanelProps) {
  return (
    <div className="xl:col-span-7 flex flex-col gap-5">
      {/* Logos & Visual Marks */}
      <section className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Logos &amp; brand marks
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Used on video end-cards, sponsored headers, and static overlays.
            </p>
          </div>
          <input
            ref={svgInputRef}
            type="file"
            accept=".svg,image/*"
            onChange={onUploadSvg}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => svgInputRef.current?.click()}
            className="self-start sm:self-auto rounded-full bg-light-surface-container border border-light-outline-variant px-4 py-2 font-body text-label-md text-light-on-surface whitespace-nowrap hover:bg-pastel-yellow transition-colors shrink-0"
          >
            Upload SVG
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex items-center justify-between">
            <div>
              <div className="font-body text-label-sm text-light-on-surface-variant">
                Primary wordmark
              </div>
              <div
                id="kit-wordmark"
                className="mt-1 font-headline text-headline-sm text-light-on-surface"
              >
                {activeKit.name}
              </div>
            </div>
            <span className="rounded-full bg-pastel-mint px-2.5 py-1 font-body text-label-sm text-success">
              Light
            </span>
          </div>

          <div className="rounded-lg bg-light-primary p-4 flex items-center justify-between">
            <div>
              <div className="font-body text-label-sm text-light-on-primary/70">
                Dark surface mark
              </div>
              <div
                id="kit-wordmark-dark"
                className="mt-1 font-headline text-headline-sm text-light-on-primary"
              >
                {activeKit.name}
              </div>
            </div>
            <span className="rounded-full bg-light-surface-card/15 px-2.5 py-1 font-body text-label-sm text-light-on-primary">
              Dark
            </span>
          </div>
        </div>
      </section>

      {/* Brand Colors */}
      <section className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Brand color palette
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Applied automatically to CTA buttons, captions, and graphic frames.
            </p>
          </div>
          <span
            id="kit-palette-tag"
            className="rounded-full bg-pastel-blue px-3 py-1 font-body text-label-sm text-light-on-surface shrink-0"
          >
            4 tokens
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              label: 'Primary Ink',
              role: 'Headlines & CTAs',
              value: primaryColor,
              onChange: onPrimaryColorChange,
              bordered: false,
            },
            {
              label: 'Brand Accent',
              role: 'Action highlights',
              value: secondaryColor,
              onChange: onSecondaryColorChange,
              bordered: false,
            },
            {
              label: 'Badge Tint',
              role: 'Hook callouts',
              value: badgeTint,
              onChange: onBadgeTintChange,
              bordered: false,
            },
            {
              label: 'Canvas',
              role: 'Card backgrounds',
              value: canvasColor,
              onChange: onCanvasColorChange,
              bordered: true,
            },
          ].map((swatch) => (
            <label
              key={swatch.label}
              title={`Click to edit ${swatch.label} (${swatch.value.toUpperCase()})`}
              className="rounded-lg border border-light-outline-variant p-3 flex flex-col gap-2 cursor-pointer hover:border-light-primary transition-colors"
            >
              <div
                className={`relative h-12 rounded-sm overflow-hidden ${
                  swatch.bordered ? 'border border-light-outline-variant' : ''
                }`}
                style={{ backgroundColor: swatch.value }}
              >
                <input
                  type="color"
                  value={swatch.value}
                  onChange={(e) => swatch.onChange(e.target.value)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  aria-label={swatch.label}
                />
              </div>
              <div className="font-body text-label-md text-light-on-surface">{swatch.label}</div>
              <div className="font-body text-label-sm text-light-on-surface-variant">
                {swatch.role}
              </div>
            </label>
          ))}
        </div>
      </section>

      {/* Typography & Brand Voice */}
      <section className="rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4 shadow-sm">
        <h2 className="font-headline text-headline-sm text-light-on-surface">
          Typography &amp; brand voice
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="kit-display-font"
              className="block font-body text-label-md text-light-on-surface mb-1.5"
            >
              Display font
            </label>
            <select
              id="kit-display-font"
              value={font}
              onChange={(e) => onFontChange(e.target.value)}
              className="w-full rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2 font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
            >
              <option value="Bricolage Grotesque">Bricolage Grotesque</option>
              <option value="DM Sans">DM Sans</option>
              <option value="Newsreader">Newsreader</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="kit-tone"
              className="block font-body text-label-md text-light-on-surface mb-1.5"
            >
              Ad copy tone
            </label>
            <select
              id="kit-tone"
              value={voiceTone}
              onChange={(e) => onVoiceToneChange(e.target.value)}
              className="w-full rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2 font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
            >
              <option value="Direct & Plain-Spoken">Direct &amp; Plain-Spoken</option>
              <option value="Warm & Conversational">Warm &amp; Conversational</option>
              <option value="Crisp Editorial">Crisp Editorial</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="kit-guidelines"
            className="block font-body text-label-md text-light-on-surface mb-1.5"
          >
            Brand guidelines &amp; key proof points
          </label>
          <textarea
            id="kit-guidelines"
            rows={3}
            value={guidelines}
            onChange={(e) => onGuidelinesChange(e.target.value)}
            className="w-full rounded-md bg-light-surface border border-light-outline-variant px-3.5 py-2.5 font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
          />
        </div>
      </section>
    </div>
  );
}

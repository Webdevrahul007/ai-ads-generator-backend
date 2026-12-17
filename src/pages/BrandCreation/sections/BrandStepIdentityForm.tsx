import React from 'react';
import { Upload, User, X } from 'lucide-react';

interface BrandStepIdentityFormProps {
  logoInputRef: React.RefObject<HTMLInputElement | null>;
  font: string;
  logoPreview: string;
  tagline: string;
  textColor: string;
  bg1Color: string;
  bg2Color: string;
  onFontChange: (value: string) => void;
  onLogoUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveLogo: () => void;
  onTaglineChange: (value: string) => void;
  onTextColorChange: (value: string) => void;
  onBg1ColorChange: (value: string) => void;
  onBg2ColorChange: (value: string) => void;
  onBack: () => void;
  onCreateBrand: () => void;
}

export function BrandStepIdentityForm({
  logoInputRef,
  font,
  logoPreview,
  tagline,
  textColor,
  bg1Color,
  bg2Color,
  onFontChange,
  onLogoUpload,
  onRemoveLogo,
  onTaglineChange,
  onTextColorChange,
  onBg1ColorChange,
  onBg2ColorChange,
  onBack,
  onCreateBrand,
}: BrandStepIdentityFormProps) {
  return (
    <div id="step-2-panel" className="flex flex-col gap-5">
      <div>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
          Visual Identity
        </h1>
        <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
          Customize your brand appearance
        </p>
      </div>

      {/* Font Selector */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="brand-font" className="sr-only">
          Brand Font
        </label>
        <div className="rounded-lg bg-light-surface border border-light-outline-variant px-4 py-2.5 focus-within:border-light-primary">
          <select
            id="brand-font"
            value={font}
            onChange={(e) => onFontChange(e.target.value)}
            className="w-full border-0 bg-transparent p-0 font-body text-body-md text-light-on-surface focus:outline-none"
          >
            <option value="DM Sans">DM Sans</option>
            <option value="Bricolage Grotesque">Bricolage Grotesque</option>
            <option value="Inter">Inter</option>
            <option value="Newsreader">Newsreader</option>
          </select>
        </div>
      </div>

      {/* Logo Upload + Tagline */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-start">
        <input
          ref={logoInputRef}
          type="file"
          accept="image/*"
          onChange={onLogoUpload}
          className="hidden"
        />
        <div className="sm:col-span-5 rounded-lg border border-dashed border-light-outline bg-light-surface p-3 flex items-center justify-between gap-2">
          <div className="w-16 h-16 rounded-md bg-light-surface-card border border-light-outline-variant flex items-center justify-center p-1.5 shrink-0">
            {logoPreview ? (
              <img
                src={logoPreview}
                alt="Uploaded brand logo"
                className="w-full h-full object-contain"
              />
            ) : (
              <span className="font-body text-label-sm text-light-on-surface-variant text-center leading-tight">
                Logo
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              aria-label="Upload new logo"
              className="w-8 h-8 rounded-full bg-light-surface-card border border-light-outline-variant flex items-center justify-center text-light-on-surface hover:bg-pastel-yellow transition-colors"
            >
              <Upload className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onRemoveLogo}
              aria-label="Remove logo"
              className="w-8 h-8 rounded-full bg-light-surface-card border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="sm:col-span-7 flex items-center gap-2.5 rounded-lg bg-light-surface border border-light-outline-variant px-4 py-3 focus-within:border-light-primary">
          <User
            className="w-[18px] h-[18px] text-light-on-surface-variant shrink-0"
            aria-hidden="true"
          />
          <label htmlFor="brand-tagline" className="sr-only">
            Brand Tagline
          </label>
          <input
            id="brand-tagline"
            type="text"
            value={tagline}
            onChange={(e) => onTaglineChange(e.target.value)}
            placeholder="Add tagline here"
            className="w-full border-0 bg-transparent p-0 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none"
          />
        </div>
      </div>

      {/* Colors Card */}
      <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4 grid grid-cols-3 gap-3">
        {[
          { id: 'color-text-input', label: 'Text', value: textColor, onChange: onTextColorChange },
          { id: 'color-bg1-input', label: 'BG 1', value: bg1Color, onChange: onBg1ColorChange },
          { id: 'color-bg2-input', label: 'BG 2', value: bg2Color, onChange: onBg2ColorChange },
        ].map((item) => (
          <label key={item.id} className="flex flex-col items-center gap-2 cursor-pointer">
            <span className="font-body text-label-sm text-light-on-surface-variant">
              {item.label}
            </span>
            <div
              className="relative w-full h-10 rounded-full border border-light-outline-variant overflow-hidden"
              style={{ backgroundColor: item.value }}
            >
              <input
                id={item.id}
                type="color"
                value={item.value}
                onChange={(e) => item.onChange(e.target.value)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </label>
        ))}
      </div>

      {/* Step 2 Actions */}
      <div className="pt-2 flex items-center justify-between gap-3">
        <button
          id="back-step-btn"
          type="button"
          onClick={onBack}
          className="rounded-full bg-light-surface-container border border-light-outline-variant px-6 py-2.5 font-body text-label-lg text-light-on-surface hover:bg-light-outline-variant/40 transition-colors"
        >
          Back
        </button>
        <button
          id="create-brand-btn"
          type="button"
          onClick={onCreateBrand}
          className="rounded-full bg-light-primary text-light-on-primary px-7 py-3 font-body text-label-lg transition-transform duration-state-change hover:-translate-y-0.5"
        >
          Create Brand
        </button>
      </div>
    </div>
  );
}

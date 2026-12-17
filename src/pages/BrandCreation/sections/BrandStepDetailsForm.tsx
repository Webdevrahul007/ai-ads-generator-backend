import React from 'react';
import { Globe, User } from 'lucide-react';

interface BrandStepDetailsFormProps {
  nameInputRef: React.RefObject<HTMLInputElement | null>;
  website: string;
  brandName: string;
  description: string;
  catalogXmlUrl: string;
  onWebsiteChange: (value: string) => void;
  onManualEntry: () => void;
  onBrandNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onCatalogXmlChange: (value: string) => void;
  onNext: () => void;
}

export function BrandStepDetailsForm({
  nameInputRef,
  website,
  brandName,
  description,
  catalogXmlUrl,
  onWebsiteChange,
  onManualEntry,
  onBrandNameChange,
  onDescriptionChange,
  onCatalogXmlChange,
  onNext,
}: BrandStepDetailsFormProps) {
  return (
    <div id="step-1-panel" className="flex flex-col gap-5">
      <div>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
          Brand Details
        </h1>
        <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
          Enter your website URL and brand information
        </p>
      </div>

      {/* Website URL */}
      <div className="flex flex-col gap-2">
        <label htmlFor="brand-website" className="sr-only">
          Website URL
        </label>
        <div className="flex items-center gap-3 rounded-lg bg-light-surface border border-light-outline-variant px-4 py-3 focus-within:border-light-primary">
          <Globe
            className="w-[18px] h-[18px] text-light-on-surface-variant shrink-0"
            aria-hidden="true"
          />
          <input
            id="brand-website"
            type="url"
            value={website}
            onChange={(e) => onWebsiteChange(e.target.value)}
            placeholder="Enter your website URL"
            className="w-full border-0 bg-transparent p-0 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-body text-label-sm text-light-on-surface-variant">
            <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Secure https:// URLs are supported</span>
          </span>
          <button
            id="manual-entry-btn"
            type="button"
            onClick={onManualEntry}
            className="rounded-full bg-light-surface-container border border-light-outline-variant px-3 py-1 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow transition-colors"
          >
            No website? Enter manually
          </button>
        </div>
      </div>

      {/* Brand Name */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="brand-name" className="sr-only">
          Brand Name
        </label>
        <div className="flex items-center gap-3 rounded-lg bg-light-surface border border-light-outline-variant px-4 py-3 focus-within:border-light-primary">
          <User
            className="w-[18px] h-[18px] text-light-on-surface-variant shrink-0"
            aria-hidden="true"
          />
          <input
            ref={nameInputRef}
            id="brand-name"
            type="text"
            value={brandName}
            onChange={(e) => onBrandNameChange(e.target.value)}
            placeholder="Your Brand Name"
            className="w-full border-0 bg-transparent p-0 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none"
          />
        </div>
      </div>

      {/* Description */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="brand-desc" className="sr-only">
          Brand Description
        </label>
        <textarea
          id="brand-desc"
          rows={4}
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder="Share a short description about what you sell or the audience you serve."
          className="w-full rounded-lg bg-light-surface border border-light-outline-variant px-4 py-3 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none resize-none"
        />
      </div>

      {/* Product Catalog XML */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="brand-xml" className="sr-only">
          Product Catalog XML URL
        </label>
        <div className="flex items-center gap-3 rounded-lg bg-light-surface border border-light-outline-variant px-4 py-3 focus-within:border-light-primary">
          <Globe
            className="w-[18px] h-[18px] text-light-on-surface-variant shrink-0"
            aria-hidden="true"
          />
          <input
            id="brand-xml"
            type="url"
            value={catalogXmlUrl}
            onChange={(e) => onCatalogXmlChange(e.target.value)}
            placeholder="example.com/products.xml or https://example.com/products.xml"
            className="w-full border-0 bg-transparent p-0 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none"
          />
        </div>
        <span className="font-body text-label-sm text-light-on-surface-variant">
          URL to your product catalog XML for automated imports
        </span>
      </div>

      {/* Step 1 Actions */}
      <div className="pt-2 flex items-center justify-end">
        <button
          id="next-step-btn"
          type="button"
          onClick={onNext}
          className="rounded-full bg-light-primary text-light-on-primary px-7 py-3 font-body text-label-lg transition-transform duration-state-change hover:-translate-y-0.5"
        >
          Next
        </button>
      </div>
    </div>
  );
}

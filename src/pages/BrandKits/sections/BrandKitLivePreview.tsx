import type { BrandKit } from '../../../assets/catalog';
import { MediaImage } from '../../../components/common';

interface BrandKitLivePreviewProps {
  activeKit: BrandKit;
  syncBadge: 'Synced' | 'Extracting…' | 'Saved';
  primaryColor: string;
  secondaryColor: string;
  badgeTint: string;
  canvasColor: string;
  voiceTone: string;
  onSaveKit: () => void;
  onUseInStudio: () => void;
}

export function BrandKitLivePreview({
  activeKit,
  syncBadge,
  primaryColor,
  secondaryColor,
  badgeTint,
  canvasColor,
  voiceTone,
  onSaveKit,
  onUseInStudio,
}: BrandKitLivePreviewProps) {
  return (
    <aside className="xl:col-span-5 rounded-xl bg-light-surface-container p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-body text-label-md text-light-on-surface">
          Live Brand Kit Preview
        </span>
        <span
          id="kit-status"
          className="rounded-full bg-pastel-mint px-3 py-1 font-body text-label-sm text-success"
        >
          {syncBadge}
        </span>
      </div>

      <div
        className="rounded-xl bg-light-surface-card border border-light-outline-variant overflow-hidden shadow-sm flex flex-col"
        style={{ backgroundColor: canvasColor === '#FAF8F4' ? '#FFFFFF' : canvasColor }}
      >
        <div className="relative aspect-[4/3] overflow-hidden">
          <MediaImage
            src={activeKit.image}
            alt="On-brand ad preview"
            className="w-full h-full object-cover"
          />
          <div
            className="absolute top-3 left-3 rounded-full px-3 py-1 font-body text-label-sm text-light-on-surface shadow-sm"
            style={{ backgroundColor: badgeTint }}
          >
            <span id="kit-preview-badge">{activeKit.name} · Brand Kit</span>
          </div>
        </div>

        <div className="p-5 flex flex-col gap-3">
          <h3
            id="kit-preview-headline"
            className="font-headline text-headline-sm text-balance"
            style={{ color: primaryColor }}
          >
            {activeKit.previewHeadline}
          </h3>
          <p
            id="kit-preview-body"
            className="font-body text-body-sm text-light-on-surface-variant text-pretty"
          >
            {activeKit.previewBody}
          </p>
          <div className="pt-2 flex items-center justify-between gap-3 border-t border-light-outline-variant">
            <span
              id="kit-preview-tone"
              className="font-body text-label-sm text-light-on-surface-variant"
            >
              {voiceTone}
            </span>
            <span
              className="rounded-full px-4 py-2 font-body text-label-sm text-light-on-surface"
              style={{ backgroundColor: secondaryColor }}
            >
              Shop now
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-3 pt-1">
        <button
          id="save-kit-btn"
          type="button"
          onClick={onSaveKit}
          className="rounded-full bg-light-surface-card border border-light-outline-variant px-4 py-3 font-body text-label-md text-light-on-surface hover:bg-pastel-yellow transition-colors"
        >
          Save Brand Kit
        </button>
        <button
          type="button"
          onClick={onUseInStudio}
          className="inline-flex items-center justify-center rounded-full bg-light-primary text-light-on-primary px-4 py-3 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5"
        >
          Use in Ad Studio
        </button>
      </div>
    </aside>
  );
}

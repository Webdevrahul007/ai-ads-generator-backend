import { Copy, Download, Eye, Play, Volume2, VolumeX } from 'lucide-react';
import type { UgcDeckAdItem } from '../../../assets/catalog';
import { MediaImage } from '../../common';
import { getMediaAspectClass } from '../../../utils';

interface UgcDeckCardProps {
  ad: UgcDeckAdItem;
  adNumber: number;
  isUnmuted: boolean;
  onOpenPreview: (item: UgcDeckAdItem) => void;
  onDownload: (item: UgcDeckAdItem) => void;
  onToggleAudio: (id: string) => void;
  onCopyPrompt: (item: UgcDeckAdItem) => void;
}

export function UgcDeckCard({
  ad,
  adNumber,
  isUnmuted,
  onOpenPreview,
  onDownload,
  onToggleAudio,
  onCopyPrompt,
}: UgcDeckCardProps) {
  return (
    <article
      data-ratio={ad.ratio}
      onClick={() => onOpenPreview(ad)}
      className={`group relative mb-2.5 sm:mb-3 break-inside-avoid block w-full cursor-pointer rounded-xl overflow-hidden bg-light-surface-card border border-light-outline-variant hover:border-light-primary shadow-sm transition-colors ${getMediaAspectClass(
        ad.ratio,
      )}`}
    >
      <MediaImage
        src={ad.image}
        alt={ad.alt}
        className={`absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
          ad.ratio === '16:9' ? 'object-[50%_22%]' : 'object-top'
        }`}
      />

      {/* Top-left Preview & Download pills (hover-revealed) */}
      <div
        data-testid="ugc-card-top-actions"
        className="absolute top-3 left-3 flex items-center gap-1.5 z-10 opacity-0 -translate-y-1 pointer-events-none transition-all duration-200 ease-out group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:translate-y-0 group-focus-within:pointer-events-auto [@media(hover:none)]:opacity-100 [@media(hover:none)]:translate-y-0 [@media(hover:none)]:pointer-events-auto"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenPreview(ad);
          }}
          aria-label={`Preview ${ad.title}`}
          className="inline-flex items-center gap-1 rounded-full bg-light-surface-card/95 border border-light-outline-variant px-2.5 py-1 font-body text-label-sm text-light-on-surface hover:bg-pastel-blue transition-colors"
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Preview</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDownload(ad);
          }}
          aria-label={`Download UGC Ad ${adNumber}`}
          className="inline-flex items-center gap-1 rounded-full bg-pastel-yellow px-2.5 py-1 font-body text-label-sm text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314] hover:bg-pastel-yellow-deep dark:hover:bg-[#FFD23F] transition-colors"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Download</span>
        </button>
      </div>

      {/* Top-right Ratio Pill & Audio Toggle */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
        <span className="rounded-full bg-light-surface-card/95 border border-light-outline-variant px-2.5 py-1 font-body text-label-sm text-light-on-surface tabular-nums">
          {ad.ratio}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleAudio(ad.id);
          }}
          aria-label={`Toggle audio on UGC Ad ${adNumber}`}
          aria-pressed={isUnmuted}
          className="w-8 h-8 rounded-full bg-light-surface-card/95 border border-light-outline-variant flex items-center justify-center text-light-on-surface hover:bg-pastel-yellow dark:hover:text-[#FFE27A] transition-colors"
        >
          {isUnmuted ? (
            <Volume2 className="w-4 h-4" aria-hidden="true" />
          ) : (
            <VolumeX className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Center Play Button */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenPreview(ad);
          }}
          aria-label={`Play UGC Ad ${adNumber}`}
          className="pointer-events-auto w-12 h-12 rounded-full bg-light-primary/90 text-light-on-primary flex items-center justify-center shadow-md hover:scale-105 transition-transform"
        >
          <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
        </button>
      </div>

      {/* Bottom Hook Quote & Copy Prompt Bar (hover-revealed) */}
      <div
        data-testid="ugc-card-bottom-actions"
        className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/80 to-transparent pt-8 pb-3 px-3.5 flex items-center justify-between gap-2 z-10 opacity-0 translate-y-1 pointer-events-none transition-all duration-200 ease-out group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:translate-y-0 group-focus-within:pointer-events-auto [@media(hover:none)]:opacity-100 [@media(hover:none)]:translate-y-0 [@media(hover:none)]:pointer-events-auto"
      >
        <span className="font-body text-label-md text-white truncate">{ad.hookQuote}</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCopyPrompt(ad);
          }}
          aria-label={`Copy prompt for ${ad.title}`}
          className="inline-flex items-center gap-1 rounded-full bg-light-surface-card px-2.5 py-1 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow dark:hover:bg-[#FFE27A] dark:hover:text-[#131314] transition-colors shrink-0"
        >
          <Copy className="w-3 h-3" aria-hidden="true" />
          <span>Copy Prompt</span>
        </button>
      </div>
    </article>
  );
}

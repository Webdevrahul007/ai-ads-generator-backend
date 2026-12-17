import { motion } from 'framer-motion';
import { Check, Play, Volume2, VolumeX } from 'lucide-react';
import { INITIAL_VIDEO_DRAFTS } from '../../../assets/catalog';
import { MediaImage } from '../../../components/common';
import type { LibraryItem } from '../../../types';
import { formatVideoBatchMeta, getMediaAspectClass } from '../../../utils';

interface VideoDraftsGridProps {
  ratio: string;
  duration: string;
  currentBrand: string;
  prompt: string;
  unmutedDraftId: string | null;
  isSavedInLibrary: (id: string) => boolean;
  onToggleMute: (draftId: string) => void;
  onOpenPreview: (draft: (typeof INITIAL_VIDEO_DRAFTS)[number], itemId: string) => void;
  onToggleSave: (creative: LibraryItem) => void;
  onExport: (title: string) => void;
}

export function VideoDraftsGrid({
  ratio,
  duration,
  currentBrand,
  prompt,
  unmutedDraftId,
  isSavedInLibrary,
  onToggleMute,
  onOpenPreview,
  onToggleSave,
  onExport,
}: VideoDraftsGridProps) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-headline text-headline-sm text-light-on-surface">
          Generated video drafts
        </h2>
        <span
          id="video-deck-batch-meta"
          className="font-body text-label-md text-light-on-surface-variant tabular-nums"
        >
          {formatVideoBatchMeta(INITIAL_VIDEO_DRAFTS.length, ratio, duration, currentBrand)}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 items-start">
        {INITIAL_VIDEO_DRAFTS.map((draft, idx) => {
          const itemId = `${draft.id}-${ratio}-${duration}-${currentBrand}`;
          const saved = isSavedInLibrary(itemId);
          const isUnmuted = unmutedDraftId === draft.id;

          return (
            <motion.article
              key={draft.id}
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.04 }}
              onClick={() => onOpenPreview(draft, itemId)}
              className="group cursor-pointer rounded-xl bg-light-surface-card border border-light-outline-variant hover:border-light-primary p-3.5 flex flex-col justify-between gap-3.5 shadow-sm transition-colors"
            >
              <div
                data-testid="video-draft-frame"
                data-ratio={ratio}
                className={`relative rounded-md overflow-hidden bg-light-surface-container ${getMediaAspectClass(
                  ratio,
                )}`}
              >
                <MediaImage
                  src={draft.image}
                  alt={draft.alt}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-light-primary/20 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenPreview(draft, itemId);
                    }}
                    aria-label={`Open social preview for ${draft.title}`}
                    className="w-11 h-11 rounded-full bg-light-primary/90 text-light-on-primary flex items-center justify-center shadow-sm hover:scale-105 transition-transform"
                  >
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </button>
                </div>

                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span className="video-ratio-tag rounded-full bg-pastel-yellow px-2.5 py-1 font-body text-label-sm text-light-on-surface tabular-nums">
                    {ratio}
                  </span>
                  <span className="video-duration-tag rounded-full bg-light-surface-card px-2.5 py-1 font-body text-label-sm text-light-on-surface tabular-nums">
                    {duration}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleMute(draft.id);
                  }}
                  aria-label="Toggle audio preview"
                  className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-light-surface-card/90 text-light-on-surface flex items-center justify-center hover:bg-pastel-yellow transition-colors"
                >
                  {isUnmuted ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-label-md text-light-on-surface truncate">
                  {draft.title}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSave({
                        id: itemId,
                        type: 'video',
                        title: draft.title,
                        brand: currentBrand,
                        ratio,
                        duration,
                        image: draft.image,
                        promptOrScript: prompt,
                        createdAt: new Date().toISOString(),
                      });
                    }}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-body text-label-sm transition-colors ${
                      saved
                        ? 'bg-pastel-mint text-success'
                        : 'bg-light-surface-container text-light-on-surface hover:bg-pastel-yellow'
                    }`}
                  >
                    {saved && <Check className="w-3 h-3" />}
                    <span>{saved ? 'Saved' : 'Save'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onExport(draft.title);
                    }}
                    className="rounded-full bg-light-primary px-3 py-1 font-body text-label-sm text-light-on-primary hover:opacity-90 transition-opacity"
                  >
                    Export
                  </button>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}

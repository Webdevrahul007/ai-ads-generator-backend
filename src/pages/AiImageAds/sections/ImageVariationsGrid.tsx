import { motion } from 'framer-motion';
import { Check, Pencil } from 'lucide-react';
import { INITIAL_IMAGE_VARIATIONS } from '../../../assets/catalog';
import { MediaImage } from '../../../components/common';
import type { LibraryItem } from '../../../types';
import { formatImageBatchMeta, getImageAspectClass } from '../../../utils';

interface ImageVariationsGridProps {
  ratio: string;
  currentBrand: string;
  prompt: string;
  isSavedInLibrary: (id: string) => boolean;
  onOpenPreview: (
    variation: (typeof INITIAL_IMAGE_VARIATIONS)[number],
    idx: number,
    itemId: string,
  ) => void;
  onOpenEditor: (
    variation: (typeof INITIAL_IMAGE_VARIATIONS)[number],
    idx: number,
    itemId: string,
  ) => void;
  onToggleSave: (creative: LibraryItem) => void;
}

export function ImageVariationsGrid({
  ratio,
  currentBrand,
  prompt,
  isSavedInLibrary,
  onOpenPreview,
  onOpenEditor,
  onToggleSave,
}: ImageVariationsGridProps) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-headline text-headline-sm text-light-on-surface">
          Generated ad variations
        </h2>
        <span
          id="deck-batch-meta"
          className="font-body text-label-md text-light-on-surface-variant tabular-nums"
        >
          {formatImageBatchMeta(INITIAL_IMAGE_VARIATIONS.length, ratio, currentBrand)}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
        {INITIAL_IMAGE_VARIATIONS.map((variation, idx) => {
          const itemId = `${variation.id}-${ratio}-${currentBrand}`;
          const saved = isSavedInLibrary(itemId);

          return (
            <motion.article
              key={variation.id}
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.04 }}
              onClick={() => onOpenPreview(variation, idx, itemId)}
              className="group cursor-pointer rounded-xl bg-light-surface-card border border-light-outline-variant hover:border-light-primary p-3.5 flex flex-col justify-between gap-3.5 shadow-sm transition-colors"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenPreview(variation, idx, itemId);
                }}
                aria-label={`Open social preview for ${variation.title}`}
                className={`relative block w-full text-left rounded-md overflow-hidden bg-light-surface-container ${getImageAspectClass(ratio)}`}
              >
                <MediaImage
                  src={variation.image}
                  alt={variation.alt}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span className="ratio-tag absolute top-2.5 left-2.5 rounded-full bg-pastel-yellow px-2.5 py-1 font-body text-label-sm text-light-on-surface tabular-nums">
                  {ratio}
                </span>
                <span className="absolute bottom-2.5 right-2.5 rounded-full bg-light-primary/85 text-light-on-primary px-2.5 py-1 font-body text-label-sm opacity-0 group-hover:opacity-100 transition-opacity">
                  Social Preview
                </span>
              </button>
              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-label-md text-light-on-surface truncate">
                  {variation.title}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenEditor(variation, idx, itemId);
                    }}
                    aria-label={`Edit ${variation.title} in SVG Canvas Editor`}
                    className="inline-flex items-center gap-1 rounded-full bg-light-surface-container px-2.5 py-1 font-body text-label-sm text-light-on-surface hover:bg-pastel-blue transition-colors"
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSave({
                        id: itemId,
                        type: 'image',
                        title: variation.title,
                        brand: currentBrand,
                        ratio,
                        image: variation.image,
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
                    {saved && <Check className="w-3.5 h-3.5" />}
                    <span>{saved ? 'Saved' : 'Save'}</span>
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

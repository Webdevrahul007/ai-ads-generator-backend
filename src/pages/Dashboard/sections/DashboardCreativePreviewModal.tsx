import { useEffect } from 'react';
import { X } from 'lucide-react';
import { MediaImage } from '../../../components/common';
import type { DashboardCreativeItem } from '../../../utils';

interface DashboardCreativePreviewModalProps {
  creative: DashboardCreativeItem | null;
  onClose: () => void;
  onPublishCreative: (creative: DashboardCreativeItem) => void;
}

export function DashboardCreativePreviewModal({
  creative,
  onClose,
  onPublishCreative,
}: DashboardCreativePreviewModalProps) {
  useEffect(() => {
    if (!creative) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [creative, onClose]);

  if (!creative) return null;

  return (
    <div
      id="preview-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-light-primary/50 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-xl bg-light-surface-card border border-light-outline-variant p-5 flex flex-col gap-4 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3
              id="modal-title"
              className="font-headline text-headline-sm text-light-on-surface"
            >
              {creative.title}
            </h3>
            <p
              id="modal-desc"
              className="font-body text-body-sm text-light-on-surface-variant"
            >
              {creative.subtitle}
            </p>
          </div>
          <button
            id="modal-close"
            type="button"
            aria-label="Close preview"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-light-surface-container flex items-center justify-center text-light-on-surface hover:bg-pastel-yellow transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-lg overflow-hidden border border-light-outline-variant aspect-video bg-light-surface-container">
          <MediaImage
            src={creative.image}
            alt={`${creative.title} preview`}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            id="modal-close-btn"
            type="button"
            onClick={onClose}
            className="rounded-full bg-light-surface-container px-4 py-2 font-body text-label-md text-light-on-surface hover:bg-light-surface-container-high transition-colors"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => onPublishCreative(creative)}
            className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md hover:opacity-90 transition-opacity"
          >
            Publish Creative
          </button>
        </div>
      </div>
    </div>
  );
}

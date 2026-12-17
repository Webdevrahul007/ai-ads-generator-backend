import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Rocket, SlidersHorizontal, X } from 'lucide-react';
import type { AdReadyDialogViewModel } from '../../../utils';
import { MediaImage } from '../MediaImage';

export interface AdReadyToPublishDialogProps {
  open: boolean;
  viewModel: AdReadyDialogViewModel;
  isSaved: boolean;
  onClose: () => void;
  onManageAccounts: () => void;
  onEditCreative: () => void;
  onSaveToLibrary: () => void;
  onReviewAndPublish: () => void;
}

export function AdReadyToPublishDialog({
  open,
  viewModel,
  isSaved,
  onClose,
  onManageAccounts,
  onEditCreative,
  onSaveToLibrary,
  onReviewAndPublish,
}: AdReadyToPublishDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-8 overflow-y-auto"
          data-testid="ad-ready-dialog-overlay"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-light-primary/25 backdrop-blur-[1px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ad-ready-title"
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            className="relative z-10 w-full max-w-[820px] max-h-[92vh] rounded-xl bg-light-surface-card border border-light-outline-variant shadow-lg overflow-hidden flex flex-col my-auto"
          >
            {/* Dialog Header */}
            <header className="px-6 py-5 border-b border-light-outline-variant flex items-start justify-between gap-4 shrink-0">
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="inline-flex items-center gap-1.5 font-body text-label-sm text-success">
                  <CheckCircle2
                    className="w-4 h-4 fill-success text-light-surface-card shrink-0"
                    aria-hidden="true"
                  />
                  <span>Generation Complete</span>
                </div>
                <div>
                  <h2
                    id="ad-ready-title"
                    className="font-headline text-headline-sm md:text-headline-md text-light-on-surface text-balance"
                  >
                    Your ad is ready to publish
                  </h2>
                  <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant text-pretty">
                    Please review your generated ad creative, brand alignment, and export details
                    before publishing.
                  </p>
                </div>
              </div>

              <button
                id="ready-close-link"
                type="button"
                onClick={onClose}
                aria-label="Close review dialog"
                className="w-9 h-9 rounded-full bg-light-surface-container flex items-center justify-center text-light-on-surface hover:bg-pastel-yellow transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </header>

            {/* Main Dialog Body */}
            <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start overflow-y-auto">
              {/* Left Column: Clean Universal Ad Preview (5 cols) */}
              <div className="md:col-span-5">
                <div
                  id="ready-preview-frame"
                  className="max-w-[260px] mx-auto md:max-w-none rounded-xl overflow-hidden aspect-[4/5] bg-light-surface-container border border-light-outline-variant shadow-sm"
                >
                  <MediaImage
                    src={viewModel.previewImage}
                    alt={viewModel.previewAlt}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              </div>

              {/* Right Column: Universal Review Summary, Checks & Channels (7 cols) */}
              <div className="md:col-span-7 flex flex-col gap-4">
                {/* Creative Summary Card */}
                <div className="rounded-xl bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-3">
                  <div className="min-w-0">
                    <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                      Generated Creative
                    </span>
                    <h3
                      id="ready-take-title"
                      className="font-headline text-headline-sm text-light-on-surface mt-0.5"
                    >
                      {viewModel.creativeTitle}
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-light-outline-variant">
                    <div>
                      <span className="block font-body text-label-sm text-light-on-surface-variant">
                        Export Status
                      </span>
                      <span className="block font-body text-label-md text-light-on-surface">
                        {viewModel.exportStatus}
                      </span>
                    </div>
                    <div>
                      <span className="block font-body text-label-sm text-light-on-surface-variant">
                        Brand Kit
                      </span>
                      <span className="block font-body text-label-md text-light-on-surface">
                        {viewModel.brandKitLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Pre-Publish Quality Checklist */}
                <div className="rounded-xl bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-2.5">
                  <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                    Pre-Publish Review
                  </span>
                  {viewModel.checklist.map((item) => (
                    <div key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-[18px] h-[18px] mt-0.5 fill-success text-light-surface shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-body text-body-sm text-light-on-surface">{item}</span>
                    </div>
                  ))}
                </div>

                {/* Target Publish Destinations (Clean text, no pill tags) */}
                <div className="rounded-xl bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                      Publish Destinations
                    </span>
                    <button
                      type="button"
                      onClick={onManageAccounts}
                      className="font-body text-label-sm text-light-on-surface underline hover:text-accent transition-colors"
                    >
                      Manage accounts
                    </button>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface">
                    {viewModel.destinationsText}
                  </p>
                </div>
              </div>
            </div>

            {/* Dialog Footer Actions */}
            <footer className="px-6 py-4 bg-light-surface border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  id="ready-edit-link"
                  type="button"
                  onClick={onEditCreative}
                  className="inline-flex items-center gap-2 rounded-full bg-light-surface-card border border-light-outline-variant px-4 py-2.5 font-body text-label-md text-light-on-surface hover:bg-pastel-yellow transition-colors whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Edit Creative</span>
                </button>
                <button
                  id="ready-save-library-btn"
                  type="button"
                  onClick={onSaveToLibrary}
                  className="inline-flex items-center gap-2 rounded-full bg-light-surface-container px-4 py-2.5 font-body text-label-md text-light-on-surface hover:bg-light-outline-variant/40 transition-colors whitespace-nowrap"
                >
                  <span>{isSaved ? 'Saved in Library' : 'Save to Library'}</span>
                </button>
              </div>

              <button
                id="ready-publish-link"
                type="button"
                onClick={onReviewAndPublish}
                className="inline-flex items-center gap-2 rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-body text-label-lg transition-transform duration-state-change hover:-translate-y-0.5 whitespace-nowrap"
              >
                <Rocket className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Review &amp; Publish Ad</span>
              </button>
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

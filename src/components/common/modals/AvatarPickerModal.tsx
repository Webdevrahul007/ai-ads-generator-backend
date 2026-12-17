import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Pause, Play, Search, X } from 'lucide-react';
import { DIALOG_AVATAR_SHOWCASE, type AvatarActor } from '../../../assets/catalog';
import { useAdCrexStore } from '../../../hooks/useAdCrexStore';
import { filterAvatarDialogItems } from '../../../utils';
import { MediaImage } from '../MediaImage';

interface AvatarPickerModalProps {
  open: boolean;
  selectedActorId: string;
  onSelect: (actor: AvatarActor) => void;
  onClose: () => void;
}

const DIALOG_FILTER_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'Lifestyle', label: 'Lifestyle' },
  { id: 'Tech & SaaS', label: 'Tech & SaaS' },
  { id: 'Skincare', label: 'Skincare' },
  { id: 'Fitness', label: 'Fitness' },
] as const;

export function AvatarPickerModal({
  open,
  selectedActorId,
  onSelect,
  onClose,
}: AvatarPickerModalProps) {
  const { showToast } = useAdCrexStore();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [pendingActorId, setPendingActorId] = useState<string>(selectedActorId);
  const [previewingActorId, setPreviewingActorId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const existsInShowcase = DIALOG_AVATAR_SHOWCASE.some((a) => a.id === selectedActorId);
      setPendingActorId(existsInShowcase ? selectedActorId : DIALOG_AVATAR_SHOWCASE[0].id);
      setQuery('');
      setCategory('all');
      setPreviewingActorId(null);
    }
  }, [open, selectedActorId]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const filtered = useMemo(
    () => filterAvatarDialogItems(DIALOG_AVATAR_SHOWCASE, category, query),
    [category, query],
  );

  const pendingActor =
    DIALOG_AVATAR_SHOWCASE.find((a) => a.id === pendingActorId) ?? DIALOG_AVATAR_SHOWCASE[0];

  const handleConfirm = () => {
    onSelect(pendingActor);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          id="choose-avatar-dialog"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Choose AI Avatar"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-light-primary/45"
          />

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            className="relative z-10 w-full max-w-[980px] rounded-xl bg-light-surface-card border border-light-outline-variant shadow-lg overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="px-5 sm:px-7 py-5 border-b border-light-outline-variant flex items-center justify-between gap-4 shrink-0">
              <div>
                <h1 className="font-headline text-headline-sm text-light-on-surface">
                  Choose AI Avatar
                </h1>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                  Select from 1,500+ realistic AI actors for your UGC ad
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="w-9 h-9 rounded-full bg-light-surface-container border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 sm:px-7 py-4 bg-light-surface border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 rounded-full bg-light-surface-card border border-light-outline-variant px-3.5 py-2 sm:w-72">
                <Search className="w-4 h-4 text-light-on-surface-variant shrink-0" aria-hidden="true" />
                <input
                  id="avatar-search"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name or niche..."
                  className="bg-transparent border-0 focus:outline-none font-body text-body-sm text-light-on-surface w-full"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {DIALOG_FILTER_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`avatar-filter-btn rounded-full px-3.5 py-1.5 font-body text-label-sm transition-colors ${
                        active
                          ? 'bg-pastel-yellow border border-light-primary text-light-on-surface'
                          : 'bg-light-surface-card border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 sm:p-7 overflow-y-auto flex-1">
              {filtered.length === 0 ? (
                <div className="py-12 text-center font-body text-body-md text-light-on-surface-variant">
                  No AI avatars match “{query}”. Try clearing your search or choosing All.
                </div>
              ) : (
                <div className="grid grid-cols-1 min-[400px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {filtered.map((actor) => {
                    const isSelected = actor.id === pendingActorId;
                    const isPreviewing = previewingActorId === actor.id;
                    return (
                      <div
                        key={actor.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setPendingActorId(actor.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setPendingActorId(actor.id);
                          }
                        }}
                        className={`avatar-card group text-left rounded-lg overflow-hidden flex flex-col cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-2 border-light-primary bg-pastel-yellow/35'
                            : 'border border-light-outline-variant bg-light-surface hover:border-light-primary'
                        }`}
                      >
                        <div className="relative aspect-[4/5] bg-light-surface-container overflow-hidden">
                          <MediaImage
                            src={actor.image}
                            alt={actor.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <span className="absolute top-2.5 left-2.5 rounded-full bg-light-surface-card/90 px-2.5 py-0.5 font-body text-label-sm text-light-on-surface">
                            {actor.dialogCategory}
                          </span>
                          <button
                            type="button"
                            aria-label={`Preview ${actor.name} voice`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewingActorId(isPreviewing ? null : actor.id);
                              showToast(
                                isPreviewing
                                  ? `Stopped ${actor.name} voice preview`
                                  : `Previewing ${actor.label} (${actor.voice})`,
                              );
                            }}
                            className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full bg-light-primary/85 text-light-on-primary flex items-center justify-center hover:scale-105 transition-transform"
                          >
                            {isPreviewing ? (
                              <Pause className="w-3.5 h-3.5" />
                            ) : (
                              <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
                            )}
                          </button>
                        </div>
                        <div className="p-3 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="block font-body text-label-md text-light-on-surface truncate">
                              {actor.label}
                            </span>
                            <span className="block font-body text-label-sm text-light-on-surface-variant truncate">
                              {actor.dialogSubtitle}
                            </span>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 font-body text-label-sm shrink-0 ${
                              isSelected
                                ? 'bg-light-primary text-light-on-primary'
                                : 'bg-light-surface-container text-light-on-surface-variant'
                            }`}
                          >
                            {isSelected ? 'Selected' : 'Select'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="px-5 sm:px-7 py-4 border-t border-light-outline-variant bg-light-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant">
                <span>Selected:</span>
                <strong id="selected-avatar-summary" className="text-light-on-surface font-medium">
                  {pendingActor.label}
                </strong>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full bg-light-surface-card border border-light-outline-variant px-4 py-2 font-body text-label-md text-light-on-surface-variant hover:text-light-on-surface transition-colors"
                >
                  Cancel
                </button>
                <button
                  id="confirm-avatar-btn"
                  type="button"
                  onClick={handleConfirm}
                  className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5"
                >
                  Use Selected Avatar
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

import { Link } from '@tanstack/react-router';
import { ArrowLeft, Users } from 'lucide-react';
import type { AvatarActor } from '../../../assets/catalog';
import { MediaImage } from '../../../components/common';

interface UgcAvatarSelectorPanelProps {
  selectedActor: AvatarActor;
  quickPickActors: AvatarActor[];
  onSelectActor: (actorId: string) => void;
  onOpenAvatarModal: () => void;
}

export function UgcAvatarSelectorPanel({
  selectedActor,
  quickPickActors,
  onSelectActor,
  onOpenAvatarModal,
}: UgcAvatarSelectorPanelProps) {
  return (
    <section
      aria-label="Choose AI avatar"
      className="lg:col-span-5 xl:col-span-4 rounded-xl bg-light-surface-card border border-light-outline-variant p-5 shadow-sm flex flex-col justify-between gap-5"
    >
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 font-body text-label-md text-light-on-surface-variant hover:text-light-on-surface transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </Link>
        <span className="rounded-full bg-pastel-blue/70 px-3 py-1 font-body text-label-sm text-light-on-surface whitespace-nowrap shrink-0">
          Step 1 · Actor
        </span>
      </div>

      {/* Dashed Avatar Drop/Pick Frame */}
      <div className="flex-1 rounded-lg border border-dashed border-light-outline bg-light-surface p-5 flex flex-col items-center justify-center text-center gap-4">
        <div
          id="selected-actor-preview"
          className="w-20 h-20 rounded-full bg-pastel-yellow border border-light-outline-variant overflow-hidden flex items-center justify-center"
        >
          <MediaImage
            src={selectedActor.image}
            alt={`Selected AI creator ${selectedActor.name}`}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex flex-col gap-1">
          <h2 id="actor-title" className="font-headline text-headline-sm text-light-on-surface">
            {selectedActor.label}
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Click an actor below or browse 1,500+ realistic AI creators
          </p>
        </div>

        <button
          id="browse-avatars-btn"
          type="button"
          onClick={onOpenAvatarModal}
          className="inline-flex items-center gap-2 rounded-full bg-light-primary text-light-on-primary px-5 py-2.5 font-body text-label-md whitespace-nowrap transition-transform duration-state-change hover:-translate-y-0.5"
        >
          <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Choose Avatar</span>
        </button>
      </div>

      {/* Quick Creator Swatches */}
      <div className="flex flex-col gap-2">
        <span className="font-body text-label-sm text-light-on-surface-variant">Quick pick</span>
        <div className="grid grid-cols-4 gap-2">
          {quickPickActors.map((actor) => {
            const isSelected = actor.id === selectedActor.id;
            return (
              <button
                key={actor.id}
                type="button"
                onClick={() => onSelectActor(actor.id)}
                aria-label={`Select ${actor.label}`}
                aria-pressed={isSelected}
                className={`actor-chip rounded-lg overflow-hidden aspect-square transition-all ${
                  isSelected
                    ? 'border-2 border-light-primary'
                    : 'border border-light-outline-variant hover:border-light-primary'
                }`}
              >
                <MediaImage
                  src={actor.image}
                  alt={actor.name}
                  className="w-full h-full object-cover"
                />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

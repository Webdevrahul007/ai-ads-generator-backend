import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { AVATAR_CATALOG } from '../assets/catalog';
import { AvatarPickerModal } from '../components/common';
import { UgcAdsFullScreenDeck } from '../components/UgcAdsFullScreenDeck';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import { UgcAvatarSelectorPanel } from './UgcAds/sections/UgcAvatarSelectorPanel';
import { UgcScriptComposerPanel } from './UgcAds/sections/UgcScriptComposerPanel';

export function UgcAdsPage() {
  const navigate = useNavigate();
  const {
    ugcDraft,
    updateUgcDraft,
    brandKits,
    hasGeneratedUgcAds,
    resolvedUgcAdsView,
    setUgcAdsPreferredView,
    startGenerationJob,
    showToast,
  } = useAdCrexStore();
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);

  if (resolvedUgcAdsView === 'deck') {
    return <UgcAdsFullScreenDeck />;
  }

  const selectedActor =
    AVATAR_CATALOG.find((actor) => actor.id === ugcDraft.actorId) ?? AVATAR_CATALOG[0];
  const quickPickActors = AVATAR_CATALOG.filter((actor) => actor.featuredQuickPick);

  const handleSelectActor = (actorId: string) => {
    const actor = AVATAR_CATALOG.find((a) => a.id === actorId);
    if (!actor) return;
    updateUgcDraft({ actorId: actor.id, voice: actor.voice });
  };

  const handleAudioFileChange = (file: File | undefined) => {
    if (!file) return;
    updateUgcDraft({ audioFileName: file.name });
    showToast(`Attached voiceover: ${file.name}`);
  };

  const handleGenerate = () => {
    startGenerationJob({
      source: 'ugc',
      brand: ugcDraft.brandKit,
      ratio: ugcDraft.ratio,
      duration: '15s',
      modelOrVoice: ugcDraft.voice,
      modeLabel:
        ugcDraft.inputMode === 'audio'
          ? 'Audio lip-sync UGC cut'
          : `AI Creator UGC cut · ${selectedActor.name}`,
      prompt: ugcDraft.script.trim() || `${selectedActor.label} talking-head UGC ad`,
      previewImage: selectedActor.image,
      variations: [
        `${selectedActor.name} · Hook take 1`,
        `${selectedActor.name} · Demo cut`,
        `${selectedActor.name} · Captions cut`,
        `${selectedActor.name} · CTA closer`,
      ],
    });
    showToast(`Started rendering 4 UGC ads (${selectedActor.name} · ${ugcDraft.brandKit})`);
    navigate({ to: '/generating' });
  };

  return (
    <main
      id="ugc-studio"
      className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto flex flex-col gap-6"
    >
      {/* Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
            Create UGC Ad
          </h1>
          <p className="mt-1 font-body text-body-md text-light-on-surface-variant text-pretty">
            Pair a realistic AI creator with your script or voiceover—AdCrex lip-syncs, captions,
            and formats it for paid social.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {hasGeneratedUgcAds && (
            <button
              id="ugc-studio-view-deck-btn"
              type="button"
              onClick={() => setUgcAdsPreferredView('deck')}
              className="btn-secondary-pill px-4 py-2 text-label-md"
            >
              View Full Deck
            </button>
          )}
          <span className="inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-full bg-pastel-mint px-4 py-2 font-body text-label-md text-success tabular-nums">
            <span className="w-2 h-2 rounded-full bg-success" />
            <span>1,500+ AI Actors Ready</span>
          </span>
        </div>
      </div>

      {/* Two-Panel UGC Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <UgcAvatarSelectorPanel
          selectedActor={selectedActor}
          quickPickActors={quickPickActors}
          onSelectActor={handleSelectActor}
          onOpenAvatarModal={() => setAvatarModalOpen(true)}
        />

        <UgcScriptComposerPanel
          ugcDraft={ugcDraft}
          brandKits={brandKits}
          onUpdateDraft={updateUgcDraft}
          onAudioFileChange={handleAudioFileChange}
          onGenerate={handleGenerate}
        />
      </div>

      <AvatarPickerModal
        open={avatarModalOpen}
        selectedActorId={selectedActor.id}
        onSelect={(actor) => {
          updateUgcDraft({ actorId: actor.id, voice: actor.voice });
          showToast(`Selected actor: ${actor.label}`);
        }}
        onClose={() => setAvatarModalOpen(false)}
      />
    </main>
  );
}

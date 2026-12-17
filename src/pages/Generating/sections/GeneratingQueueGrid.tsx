import { Clock, Loader2, Play } from 'lucide-react';
import { MediaImage } from '../../../components/common';
import type { GenerationJob } from '../../../types';
import type { GenerationVariationCardState } from '../../../utils';

interface GeneratingQueueGridProps {
  job: GenerationJob;
  queueMeta: string;
  queueAspectClass: string;
  cardSubtitles: readonly [string, string, string, string];
  variationCards: readonly GenerationVariationCardState[];
  onOpenReadyClip: (variationTitle: string, index: number) => void;
}

export function GeneratingQueueGrid({
  job,
  queueMeta,
  queueAspectClass,
  cardSubtitles,
  variationCards,
  onOpenReadyClip,
}: GeneratingQueueGridProps) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="font-headline text-headline-sm text-light-on-surface">Rendering queue</h2>
        <span className="font-body text-label-sm text-light-on-surface-variant">{queueMeta}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
        {variationCards.map((card) => {
          const isReady = card.status === 'ready';
          const isRendering = card.status === 'rendering';
          const badgeColor =
            card.index % 2 === 1 ? 'bg-pastel-yellow' : 'bg-pastel-blue';

          if (isReady) {
            return (
              <article
                key={`${card.index}-${card.title}`}
                className="rounded-lg bg-light-surface-card border border-light-outline-variant overflow-hidden flex flex-col"
              >
                <div
                  data-testid="generating-queue-frame"
                  data-ratio={job.ratio}
                  className={`relative w-full overflow-hidden bg-light-surface-container ${queueAspectClass}`}
                >
                  <MediaImage
                    src={job.previewImage}
                    alt={`Ready variation ${card.index + 1} — ${card.title}`}
                    className={`absolute inset-0 w-full h-full object-cover ${
                      job.ratio === '16:9' ? 'object-[50%_22%]' : 'object-top'
                    }`}
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-pastel-mint px-2.5 py-0.5 font-body text-label-sm text-success">
                    Ready
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenReadyClip(card.title, card.index)}
                    aria-label={`Preview Variation ${card.index + 1}`}
                    className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-light-surface-card/90 text-light-on-surface flex items-center justify-center shadow-sm hover:scale-105 transition-transform"
                  >
                    <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <span className="font-body text-label-md text-light-on-surface truncate">
                    {card.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenReadyClip(card.title, card.index)}
                    className="rounded-full bg-light-surface-container px-2.5 py-1 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow transition-colors shrink-0"
                  >
                    Open
                  </button>
                </div>
              </article>
            );
          }

          if (isRendering) {
            return (
              <article
                key={`${card.index}-${card.title}`}
                className="rounded-lg bg-light-surface-card border border-light-outline-variant overflow-hidden flex flex-col"
              >
                <div
                  className={`relative bg-light-surface-container flex flex-col items-center justify-center gap-3 p-4 text-center ${queueAspectClass}`}
                >
                  <div
                    className={`w-12 h-12 rounded-full ${badgeColor} flex items-center justify-center text-light-on-surface`}
                  >
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="block font-body text-label-md text-light-on-surface tabular-nums">
                      Rendering {card.percent}%
                    </span>
                    <span className="block font-body text-label-sm text-light-on-surface-variant">
                      {cardSubtitles[card.index]}
                    </span>
                  </div>
                  <span
                    className={`absolute top-3 left-3 rounded-full ${badgeColor} px-2.5 py-0.5 font-body text-label-sm text-light-on-surface tabular-nums`}
                  >
                    {card.percent}%
                  </span>
                </div>
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <span className="font-body text-label-md text-light-on-surface truncate">
                    {card.title}
                  </span>
                  <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums shrink-0">
                    {card.etaLabel}
                  </span>
                </div>
              </article>
            );
          }

          return (
            <article
              key={`${card.index}-${card.title}`}
              className="rounded-lg bg-light-surface-card border border-light-outline-variant overflow-hidden flex flex-col"
            >
              <div
                className={`relative bg-light-surface-container flex flex-col items-center justify-center gap-3 p-4 text-center ${queueAspectClass}`}
              >
                <div className="w-12 h-12 rounded-full bg-light-surface-card border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant">
                  <Clock className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <span className="block font-body text-label-md text-light-on-surface-variant">
                    Queued next
                  </span>
                  <span className="block font-body text-label-sm text-light-outline">
                    Waiting for render slot
                  </span>
                </div>
                <span className="absolute top-3 left-3 rounded-full bg-light-surface-card px-2.5 py-0.5 font-body text-label-sm text-light-on-surface-variant">
                  Queued
                </span>
              </div>
              <div className="p-3.5 flex items-center justify-between gap-2">
                <span className="font-body text-label-md text-light-on-surface truncate">
                  {card.title}
                </span>
                <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums shrink-0">
                  {card.etaLabel}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

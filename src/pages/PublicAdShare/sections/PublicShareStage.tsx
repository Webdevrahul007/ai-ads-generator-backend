import { Pause, Play } from 'lucide-react';
import { MediaImage } from '../../../components/common';
import type { PublicShareRecord } from '../../../types';
import { formatStageRatioText, getShareStageAspectClass } from '../../../utils';

interface PublicShareStageProps {
  share: PublicShareRecord;
  isPlaying: boolean;
  playbackProgress: number;
  onTogglePlay: () => void;
}

function getStageFormatLabel(adType: PublicShareRecord['adType']): string {
  if (adType === 'ugc') return 'Generated UGC Ad Creative';
  if (adType === 'video') return 'Generated Video Ad Creative';
  return 'Generated Image Ad Creative';
}

export function PublicShareStage({
  share,
  isPlaying,
  playbackProgress,
  onTogglePlay,
}: PublicShareStageProps) {
  const isPlayable = share.adType === 'video' || share.adType === 'ugc';
  const durationSeconds = Number.parseInt(share.duration ?? '15', 10) || 15;
  const elapsedSeconds = Math.round((playbackProgress / 100) * durationSeconds);

  return (
    <div className="lg:col-span-7 flex flex-col gap-5 min-w-0">
      <div className="rounded-xl bg-light-surface-card border border-light-outline-variant p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <span
              id="stage-format-label"
              className="block font-body text-label-sm text-light-on-surface-variant"
            >
              {getStageFormatLabel(share.adType)}
            </span>
            <h2
              id="stage-title"
              className="font-headline text-headline-sm text-light-on-surface truncate"
            >
              {share.creativeTitle}
            </h2>
          </div>
          <span
            id="stage-ratio-text"
            className="font-body text-label-md text-light-on-surface-variant tabular-nums shrink-0"
          >
            {formatStageRatioText(share.ratio, share.duration)}
          </span>
        </div>

        {/* Centered Creative Frame */}
        <div className="rounded-lg bg-light-surface-container p-4 sm:p-6 flex items-center justify-center">
          <div
            data-testid="public-share-stage-frame"
            data-ratio={share.ratio}
            className={`relative w-full ${getShareStageAspectClass(
              share.ratio,
            )} rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface-card shadow-sm`}
          >
            {share.customSvgPreview ? (
              <img
                id="stage-image"
                src={share.customSvgPreview}
                alt={share.creativeTitle}
                className="w-full h-full object-cover"
              />
            ) : (
              <MediaImage
                src={share.image}
                alt={share.creativeTitle}
                className={`w-full h-full object-cover ${
                  share.ratio === '16:9' ? 'object-[50%_25%]' : 'object-top'
                }`}
              />
            )}

            {isPlayable && (
              <>
                <button
                  id="stage-play-btn"
                  type="button"
                  aria-label={isPlaying ? 'Pause ad playback' : 'Preview ad playback'}
                  aria-pressed={isPlaying}
                  onClick={onTogglePlay}
                  className={`absolute inset-0 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    isPlaying
                      ? 'bg-transparent hover:bg-light-primary/15'
                      : 'bg-light-primary/15 hover:bg-light-primary/25'
                  }`}
                >
                  <span
                    className={`w-14 h-14 rounded-full bg-light-surface-card text-light-on-surface flex items-center justify-center shadow-md transition-opacity ${
                      isPlaying ? 'opacity-85 hover:opacity-100' : 'opacity-100'
                    }`}
                  >
                    {isPlaying ? (
                      <Pause className="w-6 h-6 fill-current" aria-hidden="true" />
                    ) : (
                      <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {(isPlaying || playbackProgress > 0) && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-3.5 pt-6 pb-2.5 pointer-events-none">
                    <div className="flex items-center justify-between gap-2 text-white font-body text-label-sm tabular-nums mb-1.5">
                      <span>{isPlaying ? 'Playing preview' : 'Paused'}</span>
                      <span>
                        0:{String(elapsedSeconds).padStart(2, '0')} / 0:
                        {String(durationSeconds).padStart(2, '0')}
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-white/30 overflow-hidden">
                      <div
                        className="h-full bg-pastel-yellow transition-all duration-150"
                        style={{ width: `${playbackProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

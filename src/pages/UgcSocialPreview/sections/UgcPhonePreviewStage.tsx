import {
  AudioLines,
  Film,
  Heart,
  MessageCircle,
  Music2,
  Play,
  PlayCircle,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MediaImage } from '../../../components/common';
import type { UgcPreviewPlatform, UgcSocialPreviewItem } from '../../../types';
import {
  getMediaAspectClass,
  getUgcPlacementBadgeLabel,
  getUgcPlatformPillLabel,
  getUgcPreviewFrameMaxWidthClass,
} from '../../../utils';

interface UgcPhonePreviewStageProps {
  item: UgcSocialPreviewItem;
  handleSlug: string;
  ratio: string;
  platform: UgcPreviewPlatform;
  isUnmuted: boolean;
  liked: boolean;
  onSelectPlatform: (platform: UgcPreviewPlatform) => void;
  onToggleMute: () => void;
  onOpenVideoModal: () => void;
  onToggleLike: () => void;
  onComment: () => void;
  onShare: () => void;
}

export function UgcPhonePreviewStage({
  item,
  handleSlug,
  ratio,
  platform,
  isUnmuted,
  liked,
  onSelectPlatform,
  onToggleMute,
  onOpenVideoModal,
  onToggleLike,
  onComment,
  onShare,
}: UgcPhonePreviewStageProps) {
  return (
    <div className="flex-1 flex flex-col min-w-0 bg-light-surface-container">
      {/* Top Platform Preview Switcher */}
      <header className="sticky top-0 z-30 bg-light-surface-card border-b border-light-outline-variant px-5 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="font-body text-label-md text-light-on-surface-variant">Preview:</span>
          {(
            [
              { id: 'tiktok', label: 'TikTok', icon: Music2 },
              { id: 'instagram', label: 'Instagram Reels', icon: Film },
              { id: 'youtube', label: 'YouTube Shorts', icon: PlayCircle },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = platform === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-platform={tab.id}
                aria-pressed={active}
                onClick={() => onSelectPlatform(tab.id)}
                className={`platform-tab inline-flex items-center gap-2 rounded-full border px-4 py-1.5 font-body text-label-md transition-colors ${
                  active
                    ? 'bg-pastel-yellow border-light-primary text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314] dark:border-[#FFE27A]'
                    : 'bg-light-surface-container border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <span className="inline-flex items-center gap-2 rounded-full bg-pastel-mint px-3.5 py-1.5 font-body text-label-sm text-success">
          <span className="w-2 h-2 rounded-full bg-success" />
          <span>{getUgcPlacementBadgeLabel(ratio)}</span>
        </span>
      </header>

      {/* Centered Vertical / Ratio-True Phone Preview */}
      <main className="flex-1 p-5 sm:p-8 flex items-center justify-center">
        <article
          data-testid="ugc-phone-preview"
          data-ratio={ratio}
          className={`relative w-full ${getUgcPreviewFrameMaxWidthClass(ratio)} ${getMediaAspectClass(
            ratio,
          )} rounded-2xl overflow-hidden bg-light-surface-card border border-light-outline-variant shadow-xl`}
        >
          <MediaImage
            src={item.image}
            alt={`${ratio} UGC Video Ad Preview — ${item.title}`}
            className={`w-full h-full object-cover ${
              ratio === '16:9' ? 'object-[50%_22%]' : 'object-top'
            }`}
          />

          {/* Top Platform Overlay */}
          <div className="absolute top-4 inset-x-4 flex items-center justify-between gap-2 z-10">
            <span
              id="preview-platform-pill"
              className="inline-flex items-center gap-1.5 rounded-full bg-black/65 backdrop-blur-sm px-3 py-1 font-body text-label-sm text-white"
            >
              <span className="w-2 h-2 rounded-full bg-accent" />
              <span>{getUgcPlatformPillLabel(platform)}</span>
            </span>
            <button
              id="preview-mute-btn"
              type="button"
              aria-label="Toggle preview audio"
              aria-pressed={isUnmuted}
              onClick={onToggleMute}
              className="w-9 h-9 rounded-full bg-black/65 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/80 transition-colors"
            >
              {isUnmuted ? (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Center Play Button */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            <button
              id="preview-play-btn"
              type="button"
              onClick={onOpenVideoModal}
              aria-label={`Play ${ratio} UGC Preview`}
              className="pointer-events-auto w-14 h-14 rounded-full bg-light-primary/90 text-light-on-primary flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
            >
              <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
            </button>
          </div>

          {/* Right Social Engagement Rail */}
          <div className="absolute right-3 bottom-24 flex flex-col items-center gap-3 text-white z-10">
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                aria-label={liked ? 'Unlike preview' : 'Like preview'}
                aria-pressed={liked}
                onClick={onToggleLike}
                className="w-10 h-10 rounded-full bg-black/70 backdrop-blur-sm flex items-center justify-center hover:bg-black/85 transition-colors"
              >
                <Heart
                  className={`w-5 h-5 ${liked ? 'fill-accent text-accent' : 'fill-white text-white'}`}
                  aria-hidden="true"
                />
              </button>
              <span className="rounded-full bg-black/70 px-1.5 py-0.5 font-body text-label-sm tabular-nums">
                {liked ? '14.9K' : '14.8K'}
              </span>
            </div>

            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                aria-label="Preview comments"
                onClick={onComment}
                className="w-10 h-10 rounded-full bg-black/70 backdrop-blur-sm flex items-center justify-center hover:bg-black/85 transition-colors"
              >
                <MessageCircle className="w-5 h-5" aria-hidden="true" />
              </button>
              <span className="rounded-full bg-black/70 px-1.5 py-0.5 font-body text-label-sm tabular-nums">
                312
              </span>
            </div>

            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                aria-label="Share preview"
                onClick={onShare}
                className="w-10 h-10 rounded-full bg-black/70 backdrop-blur-sm flex items-center justify-center hover:bg-black/85 transition-colors"
              >
                <Share2 className="w-5 h-5" aria-hidden="true" />
              </button>
              <span className="rounded-full bg-black/70 px-1.5 py-0.5 font-body text-label-sm tabular-nums">
                840
              </span>
            </div>
          </div>

          {/* Bottom Creator Handle & Caption Overlay */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/85 to-transparent pt-14 pb-4 px-4 pr-16 flex flex-col gap-1.5 z-10">
            <div className="flex items-center gap-2">
              <span className="font-body text-label-md text-white truncate">
                @{handleSlug}.official
              </span>
              <span className="rounded-full bg-black/75 border border-white/20 px-2 py-0.5 font-body text-label-sm text-white shrink-0">
                Sponsored
              </span>
            </div>
            <p className="font-body text-body-sm text-white/95 leading-snug">{item.hookQuote}</p>
            <div className="flex items-center gap-1.5 text-label-sm font-body text-white/80 pt-0.5">
              <AudioLines className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Original Audio · {item.actorName} Voiceover</span>
            </div>
          </div>
        </article>
      </main>
    </div>
  );
}

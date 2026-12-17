import { MessageSquare, MoreHorizontal, Play, Share2, ThumbsUp } from 'lucide-react';
import { MediaImage } from '../../../components/common';
import type { ArtboardDimensions, CanvasLayer } from '../../../lib/svgCanvasEditor';
import type { SocialPreviewItem } from '../../../types';
import { getMediaAspectClass, getSocialPreviewCardMaxWidthClass } from '../../../utils';

interface FacebookPreviewCardProps {
  item: SocialPreviewItem;
  brandMonogram: string;
  primaryCopy: string;
  bannerHeadline: string;
  bannerThemeClass: string;
  showHeadlineStrip: boolean;
  isVideo: boolean;
  savedCanvasLayers?: CanvasLayer[];
  previewArtboard: ArtboardDimensions;
  liked: boolean;
  onToggleLike: () => void;
  onComment: () => void;
  onShare: () => void;
  onPreviewVideo: () => void;
}

export function FacebookPreviewCard({
  item,
  brandMonogram,
  primaryCopy,
  bannerHeadline,
  bannerThemeClass,
  showHeadlineStrip,
  isVideo,
  savedCanvasLayers,
  previewArtboard,
  liked,
  onToggleLike,
  onComment,
  onShare,
  onPreviewVideo,
}: FacebookPreviewCardProps) {
  const hasSavedCanvasLayers = Boolean(savedCanvasLayers && savedCanvasLayers.length > 0);

  return (
    <article
      id="preview-facebook-card"
      className={`w-full ${getSocialPreviewCardMaxWidthClass(
        item.ratio,
      )} rounded-xl bg-light-surface-card border border-light-outline-variant shadow-sm overflow-hidden flex flex-col`}
    >
      {/* Post Header */}
      <div className="p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-pastel-blue border border-light-outline-variant flex items-center justify-center font-headline text-label-lg text-light-on-surface shrink-0">
            {brandMonogram}
          </div>
          <div className="min-w-0">
            <h2 className="font-body text-label-lg text-light-on-surface leading-tight truncate">
              {item.brand}
            </h2>
            <span className="font-body text-label-sm text-light-on-surface-variant">
              1m · Sponsored
            </span>
          </div>
        </div>
        <MoreHorizontal
          className="w-5 h-5 text-light-on-surface-variant shrink-0"
          aria-hidden="true"
        />
      </div>

      {/* Primary Post Copy */}
      <p
        id="fb-primary-copy"
        className="px-4 pb-3 font-body text-body-sm text-light-on-surface leading-relaxed"
      >
        {primaryCopy}
      </p>

      {/* Ad Creative Media + Safe Headline Strip */}
      <div
        data-testid="social-preview-media-frame"
        data-ratio={item.ratio}
        className={`relative w-full overflow-hidden bg-light-surface-container ${getMediaAspectClass(
          item.ratio,
        )}`}
      >
        {hasSavedCanvasLayers && savedCanvasLayers ? (
          <svg
            data-testid="social-preview-svg-artboard"
            viewBox={`0 0 ${previewArtboard.width} ${previewArtboard.height}`}
            className="absolute inset-0 w-full h-full block"
            role="img"
            aria-label={`${item.brand} — ${item.title}`}
          >
            {[...savedCanvasLayers]
              .reverse()
              .filter((layer) => layer.visible)
              .map((layer) => {
                const cx = layer.width / 2;
                const cy = layer.height / 2;
                const rx = layer.borderRadius ?? 0;
                const clipId = `sp-clip-${layer.id}`;
                return (
                  <g
                    key={layer.id}
                    transform={`translate(${layer.x}, ${layer.y}) rotate(${layer.rotation}, ${cx}, ${cy})`}
                    opacity={layer.opacity / 100}
                  >
                    <defs>
                      <clipPath id={clipId}>
                        <rect x={0} y={0} width={layer.width} height={layer.height} rx={rx} />
                      </clipPath>
                    </defs>
                    {(layer.kind === 'background' || layer.kind === 'image') && (
                      <>
                        <rect
                          x={0}
                          y={0}
                          width={layer.width}
                          height={layer.height}
                          rx={rx}
                          fill={layer.fill}
                        />
                        {layer.imageSrc && (
                          <image
                            href={layer.imageSrc}
                            x={0}
                            y={0}
                            width={layer.width}
                            height={layer.height}
                            preserveAspectRatio="xMidYMid slice"
                            clipPath={`url(#${clipId})`}
                          />
                        )}
                        {layer.strokeWidth > 0 && (
                          <rect
                            x={0}
                            y={0}
                            width={layer.width}
                            height={layer.height}
                            rx={rx}
                            fill="none"
                            stroke={layer.stroke}
                            strokeWidth={layer.strokeWidth}
                          />
                        )}
                      </>
                    )}
                    {layer.kind === 'shape' && (
                      <rect
                        x={0}
                        y={0}
                        width={layer.width}
                        height={layer.height}
                        rx={rx}
                        fill={layer.fill}
                        stroke={layer.stroke}
                        strokeWidth={layer.strokeWidth}
                      />
                    )}
                    {(layer.kind === 'badge' ||
                      layer.kind === 'headline' ||
                      layer.kind === 'text') && (
                      <>
                        <rect
                          x={0}
                          y={0}
                          width={layer.width}
                          height={layer.height}
                          rx={rx}
                          fill={layer.fill}
                          stroke={layer.stroke}
                          strokeWidth={layer.strokeWidth}
                        />
                        <text
                          x={cx}
                          y={cy}
                          dominantBaseline="central"
                          textAnchor="middle"
                          clipPath={`url(#${clipId})`}
                          fill={layer.textColor ?? '#141414'}
                          fontFamily='"Bricolage Grotesque", "DM Sans", sans-serif'
                          fontSize={layer.fontSize ?? (layer.kind === 'headline' ? 20 : 14)}
                          fontWeight={600}
                        >
                          {layer.text ?? layer.name}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}
          </svg>
        ) : (
          <MediaImage
            src={item.image}
            alt={`${item.brand} — ${item.title}`}
            className={`absolute inset-0 w-full h-full object-cover ${
              item.ratio === '16:9' ? 'object-[50%_22%]' : 'object-top'
            }`}
          />
        )}
        {isVideo && (
          <>
            <div className="absolute top-3 left-3 flex items-center gap-1.5">
              <span className="rounded-full bg-pastel-yellow px-2.5 py-1 font-body text-label-sm text-light-on-surface tabular-nums">
                {item.ratio}
              </span>
              {item.duration && (
                <span className="rounded-full bg-light-surface-card/95 px-2.5 py-1 font-body text-label-sm text-light-on-surface tabular-nums">
                  {item.duration}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onPreviewVideo}
              aria-label={`Play ${item.title} video preview`}
              className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-light-primary/90 text-light-on-primary flex items-center justify-center shadow-md hover:scale-105 transition-transform"
            >
              <Play className="w-6 h-6 fill-current ml-0.5" />
            </button>
          </>
        )}
        {showHeadlineStrip && !hasSavedCanvasLayers && (
          <div className={`absolute inset-x-0 bottom-0 px-4 py-3 text-center ${bannerThemeClass}`}>
            <span id="fb-banner-headline" className="font-headline text-headline-sm">
              {bannerHeadline}
            </span>
          </div>
        )}
      </div>

      {/* Engagement Metrics */}
      <div className="px-4 py-2.5 border-b border-light-outline-variant flex items-center justify-between gap-2 text-label-sm font-body text-light-on-surface-variant">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <span className="w-5 h-5 rounded-full bg-pastel-blue flex items-center justify-center text-light-on-surface">
            <ThumbsUp className="w-3 h-3 fill-current" aria-hidden="true" />
          </span>
          <span>{liked ? '1,201' : '1.2K'}</span>
        </span>
        <span className="tabular-nums">45 Comments · 12 Shares</span>
      </div>

      {/* Social Actions Row */}
      <div className="grid grid-cols-3 py-2 px-2">
        <button
          type="button"
          aria-pressed={liked}
          onClick={onToggleLike}
          className={`rounded-md py-2 flex items-center justify-center gap-1.5 font-body text-label-md hover:bg-light-surface-container transition-colors ${
            liked ? 'text-light-on-surface font-semibold' : 'text-light-on-surface-variant'
          }`}
        >
          <ThumbsUp className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} aria-hidden="true" />
          <span>Like</span>
        </button>
        <button
          type="button"
          onClick={onComment}
          className="rounded-md py-2 flex items-center justify-center gap-1.5 font-body text-label-md text-light-on-surface-variant hover:bg-light-surface-container transition-colors"
        >
          <MessageSquare className="w-4 h-4" aria-hidden="true" />
          <span>Comment</span>
        </button>
        <button
          type="button"
          onClick={onShare}
          className="rounded-md py-2 flex items-center justify-center gap-1.5 font-body text-label-md text-light-on-surface-variant hover:bg-light-surface-container transition-colors"
        >
          <Share2 className="w-4 h-4" aria-hidden="true" />
          <span>Share</span>
        </button>
      </div>
    </article>
  );
}

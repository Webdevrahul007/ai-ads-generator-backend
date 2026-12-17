import { MoreVertical, Play } from 'lucide-react';
import { MediaImage } from '../../../components/common';
import type { SocialPreviewItem } from '../../../types';

interface GooglePreviewCardProps {
  item: SocialPreviewItem;
  brandMonogram: string;
  brandDomain: string;
  bannerHeadline: string;
  primaryCopy: string;
  sitelinks: string[];
  isVideo: boolean;
  onPreviewVideo: () => void;
}

export function GooglePreviewCard({
  item,
  brandMonogram,
  brandDomain,
  bannerHeadline,
  primaryCopy,
  sitelinks,
  isVideo,
  onPreviewVideo,
}: GooglePreviewCardProps) {
  return (
    <article
      id="preview-google-card"
      className="w-full max-w-[540px] rounded-xl bg-light-surface-card border border-light-outline-variant shadow-sm p-5 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-pastel-yellow border border-light-outline-variant flex items-center justify-center font-headline text-label-md text-light-on-surface shrink-0">
            {brandMonogram}
          </div>
          <div className="min-w-0">
            <span className="block font-body text-label-sm text-light-on-surface truncate">
              Sponsored · {brandDomain}
            </span>
            <span className="block font-body text-label-sm text-light-on-surface-variant truncate">
              https://www.{brandDomain}/{item.brand === 'Velo Nord' ? 'commuter' : 'offer'}
            </span>
          </div>
        </div>
        <MoreVertical
          className="w-4 h-4 text-light-on-surface-variant shrink-0"
          aria-hidden="true"
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-start">
        <div className="flex-1 flex flex-col gap-1.5 min-w-0">
          <h2 id="google-headline" className="font-headline text-headline-sm text-light-on-surface">
            {bannerHeadline}
          </h2>
          <p
            id="google-copy"
            className="font-body text-body-sm text-light-on-surface-variant leading-relaxed"
          >
            {primaryCopy}
          </p>
        </div>
        <div className="relative w-full sm:w-28 h-28 rounded-lg overflow-hidden shrink-0 bg-light-surface-container">
          <MediaImage
            src={item.image}
            alt={`${item.brand} Google ad thumbnail`}
            className="w-full h-full object-cover"
          />
          {isVideo && (
            <button
              type="button"
              onClick={onPreviewVideo}
              aria-label={`Play ${item.title} video preview`}
              className="absolute inset-0 m-auto w-9 h-9 rounded-full bg-light-primary/85 text-light-on-primary flex items-center justify-center"
            >
              <Play className="w-4 h-4 fill-current ml-0.5" />
            </button>
          )}
        </div>
      </div>

      <div className="pt-3 border-t border-light-outline-variant flex flex-wrap gap-2">
        {sitelinks.map((label, idx) => (
          <span
            key={label}
            className={`rounded-full px-3 py-1 font-body text-label-sm text-light-on-surface ${
              idx === sitelinks.length - 1 ? 'bg-pastel-yellow' : 'bg-light-surface-container'
            }`}
          >
            {label}
          </span>
        ))}
      </div>
    </article>
  );
}

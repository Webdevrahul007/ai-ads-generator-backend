import type { ChangeEvent } from 'react';
import { MoreHorizontal, RotateCcw, Upload } from 'lucide-react';
import { MediaImage } from '../../../components/common';
import type { AdCallToAction, AdMediaKind } from '../../../utils';

interface SmartPreviewSidebarProps {
  pageName: string;
  pageAvatarUrl: string;
  primaryText: string;
  mediaUrl: string;
  mediaKind: AdMediaKind;
  mediaFileName: string | null;
  previewDomain: string;
  callToAction: AdCallToAction;
  onReplaceMedia: (file: File) => void;
  onResetMedia: () => void;
}

export function SmartPreviewSidebar({
  pageName,
  pageAvatarUrl,
  primaryText,
  mediaUrl,
  mediaKind,
  mediaFileName,
  previewDomain,
  callToAction,
  onReplaceMedia,
  onResetMedia,
}: SmartPreviewSidebarProps) {
  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onReplaceMedia(file);
    }
    event.target.value = '';
  };

  return (
    <aside className="lg:col-span-4 bg-light-surface-container border-t lg:border-t-0 lg:border-l border-light-outline-variant p-5 sm:p-6 lg:p-8 flex flex-col items-center justify-start gap-5">
      <div className="w-full max-w-[360px] flex items-center justify-between gap-2">
        <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
          Smart Preview
        </span>
        <span className="rounded-full bg-pastel-blue px-2.5 py-0.5 font-body text-label-sm text-light-on-surface">
          Feed Ad
        </span>
      </div>

      {/* Social Feed Ad Preview Card */}
      <article className="w-full max-w-[360px] rounded-[20px] bg-light-surface-card border border-light-outline-variant shadow-sm overflow-hidden flex flex-col">
        {/* Page Header */}
        <div className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MediaImage
              src={pageAvatarUrl}
              alt={`${pageName} page avatar`}
              className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0"
            />
            <div className="min-w-0">
              <div
                id="preview-page-name"
                className="font-headline text-label-md text-light-on-surface truncate"
              >
                {pageName}
              </div>
              <div className="font-body text-label-sm text-light-on-surface-variant">
                Sponsored
              </div>
            </div>
          </div>
          <MoreHorizontal
            className="w-5 h-5 text-light-on-surface-variant shrink-0"
            aria-hidden="true"
          />
        </div>

        {/* Primary Text */}
        <p
          id="preview-primary-text"
          className="px-4 pb-3 font-body text-body-sm text-light-on-surface text-pretty whitespace-pre-line"
        >
          {primaryText || 'Write primary ad copy to preview how it appears above your creative.'}
        </p>

        {/* Uploaded Ad Creative Media */}
        <div className="relative aspect-square bg-light-surface-container overflow-hidden">
          {mediaKind === 'video' ? (
            <video
              src={mediaUrl}
              controls
              muted
              playsInline
              className="w-full h-full object-cover"
            />
          ) : (
            <MediaImage
              src={mediaUrl}
              alt={`Uploaded ad creative preview for ${pageName}`}
              className="w-full h-full object-cover"
            />
          )}

          <div className="absolute bottom-3 right-3 flex items-center gap-2">
            {mediaFileName && (
              <button
                type="button"
                onClick={onResetMedia}
                title="Restore default creative"
                aria-label="Restore default creative"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-card/95 border border-light-outline-variant text-light-on-surface hover:bg-pastel-yellow transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <label className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-card/95 border border-light-outline-variant px-3 py-1.5 font-body text-label-sm text-light-on-surface cursor-pointer hover:bg-pastel-yellow transition-colors">
              <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Replace Media</span>
              <input
                id="input-replace-media"
                type="file"
                accept="image/*,video/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {/* Link & CTA Strip */}
        <div className="p-3.5 bg-light-surface border-t border-light-outline-variant flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div
              id="preview-domain"
              className="font-body text-label-sm text-light-on-surface-variant uppercase truncate"
            >
              {previewDomain}
            </div>
            <div
              id="preview-headline"
              className="font-headline text-label-md text-light-on-surface truncate"
            >
              {pageName}
            </div>
          </div>
          <span
            id="preview-cta"
            className="rounded-[10px] bg-light-surface-container border border-light-outline-variant px-3.5 py-2 font-body text-label-sm text-light-on-surface shrink-0 whitespace-nowrap"
          >
            {callToAction}
          </span>
        </div>
      </article>
    </aside>
  );
}

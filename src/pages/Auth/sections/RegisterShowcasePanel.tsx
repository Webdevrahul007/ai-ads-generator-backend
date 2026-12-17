import { MEDIA_URLS } from '../../../assets/mediaUrls';
import { MediaImage } from '../../../components/common';

export function RegisterShowcasePanel() {
  return (
    <aside
      aria-label="AdCrex studio highlights"
      className="lg:col-span-6 bg-light-surface-container p-6 sm:p-10 lg:p-14 flex items-center justify-center"
    >
      <div className="w-full max-w-[480px] flex flex-col gap-6">
        <div className="rounded-xl bg-light-surface-card border border-light-outline-variant p-4 shadow-sm flex flex-col gap-4">
          <div className="relative rounded-lg overflow-hidden aspect-[4/3] bg-light-surface-container">
            <MediaImage
              src={MEDIA_URLS.IMG_14}
              alt="AdCrex generated campaign creative for Velo Nord"
              className="w-full h-full object-cover"
            />
            <span className="absolute top-3 left-3 rounded-full bg-pastel-yellow px-3 py-1 font-body text-label-sm text-light-on-surface">
              Generated in 22s
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="block font-headline text-label-lg text-light-on-surface">
                Velo Nord — Spring Launch
              </span>
              <span className="block font-body text-body-sm text-light-on-surface-variant">
                4 UGC cuts · 6 static variants · Ready for Meta
              </span>
            </div>
            <span className="rounded-full bg-pastel-mint px-3 py-1 font-body text-label-sm text-success tabular-nums shrink-0">
              3.4x ROAS
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-lg bg-light-surface-card border border-light-outline-variant p-3.5">
            <span className="block font-headline text-headline-sm text-light-on-surface tabular-nums">
              1,500+
            </span>
            <span className="block font-body text-label-sm text-light-on-surface-variant">
              AI UGC actors
            </span>
          </div>
          <div className="rounded-lg bg-light-surface-card border border-light-outline-variant p-3.5">
            <span className="block font-headline text-headline-sm text-light-on-surface tabular-nums">
              1-click
            </span>
            <span className="block font-body text-label-sm text-light-on-surface-variant">
              Brand Kit sync
            </span>
          </div>
          <div className="rounded-lg bg-light-surface-card border border-light-outline-variant p-3.5">
            <span className="block font-headline text-headline-sm text-light-on-surface tabular-nums">
              50
            </span>
            <span className="block font-body text-label-sm text-light-on-surface-variant">
              Free trial credits
            </span>
          </div>
        </div>

        <blockquote className="rounded-xl bg-pastel-yellow/50 border border-light-outline-variant p-5 flex items-start gap-3.5">
          <MediaImage
            src={MEDIA_URLS.IMG_3}
            alt="Hanna Lindholm"
            className="w-11 h-11 rounded-full object-cover shrink-0"
          />
          <div>
            <p className="font-body text-body-sm text-light-on-surface leading-relaxed">
              “We replaced a three-week studio shoot with one AdCrex Brand Kit and launched 18
              winning variations in an afternoon.”
            </p>
            <footer className="mt-1.5 font-body text-label-sm text-light-on-surface-variant">
              Hanna Lindholm · Creative Lead, Velo Nord
            </footer>
          </div>
        </blockquote>
      </div>
    </aside>
  );
}

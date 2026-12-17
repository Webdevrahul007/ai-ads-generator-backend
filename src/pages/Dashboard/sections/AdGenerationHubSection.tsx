import { Link } from '@tanstack/react-router';
import { MediaImage } from '../../../components/common';
import { DASHBOARD_AD_FORMATS } from '../../../utils';

export function AdGenerationHubSection() {
  return (
    <article
      aria-labelledby="ai-ad-generation-hub-heading"
      className="xl:col-span-9 rounded-xl bg-light-surface-card border border-light-outline-variant p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-sm"
    >
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="ai-ad-generation-hub-heading"
            className="font-headline text-headline-sm text-light-on-surface"
          >
            AI Ad Generation Hub
          </h2>
          <span className="rounded-full bg-light-surface-container px-3 py-1 font-body text-label-sm text-light-on-surface-variant whitespace-nowrap shrink-0">
            3 ad formats
          </span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Choose a format and let AdCrex generate your next ad.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1 items-stretch">
        {DASHBOARD_AD_FORMATS.map((format) => {
          const ctaClass =
            format.ctaVariant === 'primary-yellow'
              ? 'bg-[#FFE27A] hover:bg-[#FFD23F] border border-[#141414] dark:border-[#FFE27A] text-[#141414]'
              : 'bg-light-primary hover:opacity-90 text-light-on-primary';

          return (
            <div
              key={format.id}
              data-ad-format={format.id}
              className={`rounded-[20px] p-3.5 flex flex-col justify-between gap-4 transition-transform duration-state-change ${format.cardClass}`}
            >
              <div className="flex flex-col gap-3.5">
                <div className="relative aspect-[4/3] w-full rounded-[14px] overflow-hidden bg-light-surface-container">
                  <MediaImage
                    src={format.image}
                    alt={format.imageAlt}
                    className={`w-full h-full object-cover ${
                      format.id === 'ugc' ? 'object-top' : 'object-center'
                    }`}
                  />
                  {format.recommended && (
                    <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-[#EB6308] px-2.5 py-0.5 font-body text-[11px] font-bold tracking-wide uppercase text-white shadow-sm">
                      RECOMMENDED
                    </span>
                  )}
                  <span className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-full bg-[#FFE27A] px-2.5 py-0.5 font-body text-[11px] font-semibold text-[#141414] shadow-sm tabular-nums">
                    {format.badgeLabel}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5 px-0.5">
                  <h3 className="font-headline text-[15px] leading-snug font-semibold tracking-tight text-light-on-surface">
                    {format.title}
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant leading-snug">
                    {format.description}
                  </p>
                </div>
              </div>

              <Link
                to={format.to}
                className={`w-full inline-flex items-center justify-center whitespace-nowrap rounded-full px-3 py-2.5 font-body text-label-md font-semibold transition-all duration-state-change hover:-translate-y-0.5 ${ctaClass}`}
              >
                {format.ctaLabel}
              </Link>
            </div>
          );
        })}
      </div>
    </article>
  );
}

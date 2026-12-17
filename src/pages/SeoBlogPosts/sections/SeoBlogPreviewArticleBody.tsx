import { MediaImage } from '../../../components/common';
import type { ResolvedSeoArticlePreview, SeoBlogPost } from '../../../types';

interface SeoBlogPreviewArticleBodyProps {
  post: SeoBlogPost;
  preview: ResolvedSeoArticlePreview;
}

export function SeoBlogPreviewArticleBody({
  post,
  preview,
}: SeoBlogPreviewArticleBodyProps) {
  return (
    <div className="p-6 sm:p-8 flex flex-col gap-6 max-h-[68vh] overflow-y-auto">
      {/* Hero Image */}
      <div className="relative rounded-lg overflow-hidden aspect-[21/9] bg-light-surface-container shrink-0">
        <MediaImage
          src={post.image}
          alt={post.imageAlt}
          className="w-full h-full object-cover"
        />
      </div>

      {/* Article Title & Byline */}
      <div className="flex flex-col gap-2 max-w-prose">
        <div className="flex flex-wrap items-center gap-2 font-body text-label-sm text-light-on-surface-variant">
          <span className="rounded-full bg-pastel-blue px-2.5 py-0.5 text-light-on-surface dark:bg-[#CFE3FF] dark:text-[#131314]">
            {preview.categoryLabel}
          </span>
          <span>By {preview.author}</span>
          <span>·</span>
          <span className="tabular-nums">{preview.publishedDate}</span>
        </div>
        <h2 className="font-headline text-headline-md text-light-on-surface text-balance">
          {preview.fullTitle}
        </h2>
      </div>

      {/* Editorial Copy */}
      <div className="flex flex-col gap-4 max-w-prose">
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          {preview.introParagraph}
        </p>

        <h3 className="font-headline text-headline-sm text-light-on-surface pt-1">
          {preview.leadSection.heading}
        </h3>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          {preview.leadSection.summary}
        </p>

        {/* Key Takeaways / Spec Benchmarks Callout */}
        <div className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-2.5">
          <div className="font-headline text-label-lg text-light-on-surface">
            {preview.benchmarksTitle}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {preview.benchmarks.map((metric) => (
              <div
                key={metric.label}
                className="rounded-md bg-light-surface-card border border-light-outline-variant p-3"
              >
                <div className="font-body text-label-sm text-light-on-surface-variant">
                  {metric.label}
                </div>
                <div className="font-headline text-headline-sm text-light-on-surface tabular-nums">
                  {metric.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        <h3 className="font-headline text-headline-sm text-light-on-surface pt-1">
          {preview.closingSection.heading}
        </h3>
        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
          {preview.closingSection.summary}
        </p>
      </div>
    </div>
  );
}

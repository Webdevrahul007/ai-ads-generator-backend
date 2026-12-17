import { Check } from 'lucide-react';
import { MediaImage } from '../../../components/common';
import type { SeoBlogPost } from '../../../types';

interface SeoBlogPostCardProps {
  post: SeoBlogPost;
  onPreview: (post: SeoBlogPost) => void;
  onPublish: (postId: string) => void;
}

export function SeoBlogPostCard({ post, onPreview, onPublish }: SeoBlogPostCardProps) {
  const wordBadgeClass =
    post.wordBadgeTone === 'blue'
      ? 'bg-pastel-blue text-light-on-surface dark:bg-[#CFE3FF] dark:text-[#131314]'
      : 'bg-pastel-yellow text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314]';

  return (
    <article
      data-seo-post-id={post.id}
      className="rounded-xl bg-light-surface-card border border-light-outline-variant p-4 flex flex-col justify-between gap-4 shadow-sm"
    >
      <div className="flex flex-col gap-3">
        <div className="relative rounded-md overflow-hidden aspect-[16/10] bg-light-surface-container">
          <MediaImage
            src={post.image}
            alt={post.imageAlt}
            className="w-full h-full object-cover"
          />
          <span
            className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-1 font-body text-label-sm tabular-nums ${wordBadgeClass}`}
          >
            {post.wordCountLabel}
          </span>
          <span className="absolute top-2.5 right-2.5 rounded-full bg-pastel-mint px-2.5 py-1 font-body text-label-sm text-success dark:bg-[#CDEFD9] dark:text-[#1F6B3F] tabular-nums">
            SEO {post.seoScore}
          </span>
        </div>

        <div>
          <div className="font-body text-label-sm text-light-on-surface-variant">
            {post.brand} · {post.keyword}
          </div>
          <h2 className="font-headline text-headline-sm text-light-on-surface">{post.title}</h2>
        </div>

        <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
          {post.summary}
        </p>
      </div>

      <div className="pt-3 border-t border-light-outline-variant flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPreview(post)}
          className="flex-1 inline-flex items-center justify-center rounded-full bg-light-surface-container text-light-on-surface px-4 py-2.5 font-body text-label-md hover:bg-pastel-yellow dark:hover:bg-[#FFE27A] dark:hover:text-[#131314] transition-colors"
        >
          Preview
        </button>

        {post.posted ? (
          <button
            type="button"
            disabled
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-pastel-mint text-success dark:bg-[#CDEFD9] dark:text-[#1F6B3F] px-4 py-2.5 font-body text-label-md cursor-default"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Posted</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onPublish(post.id)}
            className="post-action-btn flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-light-primary text-light-on-primary px-4 py-2.5 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5"
          >
            Post
          </button>
        )}
      </div>
    </article>
  );
}

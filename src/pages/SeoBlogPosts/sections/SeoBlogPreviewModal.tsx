import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Link2, Pencil, X } from 'lucide-react';
import type { SeoBlogPost } from '../../../types';
import { buildSeoArticlePreviewData } from '../../../utils';
import { SeoBlogPreviewArticleBody } from './SeoBlogPreviewArticleBody';

interface SeoBlogPreviewModalProps {
  post: SeoBlogPost | null;
  onClose: () => void;
  onPublish: (postId: string) => void;
  onCopyHtml: (post: SeoBlogPost) => void;
  onEditInGenerator: (post: SeoBlogPost) => void;
}

export function SeoBlogPreviewModal({
  post,
  onClose,
  onPublish,
  onCopyHtml,
  onEditInGenerator,
}: SeoBlogPreviewModalProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCopied(false);
    if (!post) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [post, onClose]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const preview = post ? buildSeoArticlePreviewData(post) : null;

  const handleCopyClick = () => {
    if (!post) return;
    onCopyHtml(post);
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <AnimatePresence>
      {post && preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-labelledby="article-preview-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-light-primary/35 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.985 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            className="relative z-10 w-full max-w-[920px] rounded-xl bg-light-surface-card border border-light-outline-variant shadow-lg overflow-hidden flex flex-col max-h-[92vh]"
          >
            {/* Dialog Header */}
            <header className="px-5 sm:px-6 py-4 border-b border-light-outline-variant flex items-start sm:items-center justify-between gap-3 shrink-0">
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1
                    id="article-preview-title"
                    className="font-headline text-headline-sm text-light-on-surface"
                  >
                    Article Preview
                  </h1>
                  <span className="rounded-full bg-pastel-mint px-2.5 py-0.5 font-body text-label-sm text-success dark:bg-[#CDEFD9] dark:text-[#1F6B3F] tabular-nums">
                    SEO {post.seoScore}
                  </span>
                  <span className="rounded-full bg-pastel-yellow px-2.5 py-0.5 font-body text-label-sm text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314] tabular-nums">
                    {post.wordCountLabel}
                  </span>
                  <span className="rounded-full bg-light-surface-container px-2.5 py-0.5 font-body text-label-sm text-light-on-surface-variant tabular-nums">
                    {preview.readTimeLabel}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {post.brand} · Target keyword: {post.keyword}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close article preview"
                className="w-9 h-9 rounded-full bg-light-surface-container flex items-center justify-center text-light-on-surface hover:bg-pastel-yellow dark:hover:bg-[#FFE27A] dark:hover:text-[#131314] transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </header>

            {/* SEO Meta Strip */}
            <div className="px-6 py-3 bg-light-surface border-b border-light-outline-variant grid grid-cols-1 md:grid-cols-12 gap-3 items-center shrink-0">
              <div className="md:col-span-5 flex items-center gap-2 min-w-0">
                <Link2
                  className="w-4 h-4 text-light-on-surface-variant shrink-0"
                  aria-hidden="true"
                />
                <span className="font-body text-label-sm text-light-on-surface-variant truncate">
                  {preview.slug}
                </span>
              </div>
              <div className="md:col-span-7 font-body text-body-sm text-light-on-surface-variant text-pretty">
                <span className="font-body text-label-sm text-light-on-surface">Meta:</span>{' '}
                {post.metaDescription}
              </div>
            </div>

            {/* Article Reader Body */}
            <SeoBlogPreviewArticleBody post={post} preview={preview} />

            {/* Dialog Footer */}
            <footer className="px-6 py-4 bg-light-surface border-t border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  id="copy-html-btn"
                  type="button"
                  onClick={handleCopyClick}
                  className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-card border border-light-outline-variant px-4 py-2 font-body text-label-md text-light-on-surface hover:bg-light-surface-container transition-colors"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span id="copy-html-label">{copied ? 'Copied HTML' : 'Copy HTML'}</span>
                </button>

                <button
                  id="preview-edit-generator-btn"
                  type="button"
                  onClick={() => onEditInGenerator(post)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-card border border-light-outline-variant px-4 py-2 font-body text-label-md text-light-on-surface hover:bg-pastel-yellow dark:hover:bg-[#FFE27A] dark:hover:text-[#131314] transition-colors"
                >
                  <Pencil className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Edit in Generator</span>
                </button>
              </div>

              <div className="flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full bg-light-surface-card border border-light-outline-variant px-5 py-2.5 font-body text-label-md text-light-on-surface hover:bg-light-surface-container transition-colors"
                >
                  Close
                </button>

                {post.posted ? (
                  <button
                    id="preview-publish-btn"
                    type="button"
                    disabled
                    className="inline-flex items-center gap-1.5 rounded-full bg-pastel-mint text-success dark:bg-[#CDEFD9] dark:text-[#1F6B3F] px-6 py-2.5 font-body text-label-md cursor-default"
                  >
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Posted</span>
                  </button>
                ) : (
                  <button
                    id="preview-publish-btn"
                    type="button"
                    onClick={() => onPublish(post.id)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5"
                  >
                    <span>Post</span>
                  </button>
                )}
              </div>
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

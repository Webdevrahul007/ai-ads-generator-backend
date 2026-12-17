import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText } from 'lucide-react';
import { EmptyStateSection, MobileDeckStatusBar } from '../components/common';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import type {
  SeoBlogPost,
  SeoSearchIntent,
  SeoWordCountOption,
  SeoWritingTone,
} from '../types';
import {
  buildGeneratedSeoPost,
  DEFAULT_SEO_PROMPT,
  formatEmptyCountLabel,
  formatMobileDeckCountLabel,
  PAGE_EMPTY_STATE_PRESETS,
  serializeSeoArticleHtml,
  suggestSeoKeywords,
} from '../utils';
import { SeoBlogComposerDock } from './SeoBlogPosts/sections/SeoBlogComposerDock';
import { SeoBlogPostCard } from './SeoBlogPosts/sections/SeoBlogPostCard';
import { SeoBlogPreviewModal } from './SeoBlogPosts/sections/SeoBlogPreviewModal';

const FALLBACK_BRANDS = ['Velo Nord', 'crumb&co', 'Dewy Lab', 'Kindred'];

function mapWordCountOption(label: string): SeoWordCountOption {
  const numeric = parseInt(label.replace(/[^0-9]/g, ''), 10);
  if (numeric >= 1700) return '2,000 words';
  if (numeric <= 950) return '800 words';
  return '1,200 words';
}

export function SeoBlogPostsPage() {
  const {
    brandKits,
    sidebarCollapsed,
    seoBlogPosts,
    addSeoBlogPost,
    publishSeoBlogPost,
    showToast,
    startGlobalLoading,
    stopGlobalLoading,
  } = useAdCrexStore();

  const [prompt, setPrompt] = useState<string>(DEFAULT_SEO_PROMPT);
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [tone, setTone] = useState<SeoWritingTone>('Editorial');
  const [wordCount, setWordCount] = useState<SeoWordCountOption>('1,200 words');
  const [intent, setIntent] = useState<SeoSearchIntent>('Commercial');
  const [selectedBrand, setSelectedBrand] = useState<string>(brandKits[0]?.name ?? 'Velo Nord');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [previewPostId, setPreviewPostId] = useState<string | null>(null);

  const generateTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (generateTimerRef.current !== null) {
        window.clearTimeout(generateTimerRef.current);
      }
      stopGlobalLoading('seo-generate');
    };
  }, [stopGlobalLoading]);

  const brandOptions = useMemo(() => {
    const names = Array.from(
      new Set([
        ...brandKits.map((kit) => kit.name),
        ...seoBlogPosts.map((post) => post.brand),
        ...FALLBACK_BRANDS,
      ]),
    );
    return names.map((name) => ({ value: name, label: name }));
  }, [brandKits, seoBlogPosts]);

  const previewPost: SeoBlogPost | null = useMemo(
    () => seoBlogPosts.find((post) => post.id === previewPostId) ?? null,
    [previewPostId, seoBlogPosts],
  );

  const focusComposerPrompt = () => {
    const mobileEl = document.getElementById('seo-deck-mobile-prompt');
    const desktopEl = document.getElementById('seo-deck-prompt');
    if (mobileEl && mobileEl.offsetParent !== null) {
      mobileEl.focus();
    } else {
      desktopEl?.focus();
    }
  };

  const handleSuggestKeywords = () => {
    const nextPrompt = suggestSeoKeywords(prompt, tone, intent);
    setPrompt(nextPrompt);
    showToast('Added suggested long-tail SEO keywords');
  };

  const handleGenerate = () => {
    if (isGenerating) return;
    setIsGenerating(true);
    startGlobalLoading({
      id: 'seo-generate',
      mode: 'bar',
      label: 'Generating SEO blog article…',
    });

    generateTimerRef.current = window.setTimeout(() => {
      const generatedPost = buildGeneratedSeoPost({
        prompt,
        brand: selectedBrand,
        tone,
        wordCount,
        intent,
        existingCount: seoBlogPosts.length,
        sourceUrl,
      });
      addSeoBlogPost(generatedPost);
      setIsGenerating(false);
      stopGlobalLoading('seo-generate');
      showToast(`Generated "${generatedPost.title}" (SEO ${generatedPost.seoScore})`);
    }, 650);
  };

  const handleCopyHtml = (post: SeoBlogPost) => {
    const html = serializeSeoArticleHtml(post);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(html).catch(() => {});
    }
    showToast(`Copied article HTML for "${post.title}"`);
  };

  const handleEditInGenerator = (post: SeoBlogPost) => {
    setPrompt(`${post.fullTitle ?? post.title} — target keyword: ${post.keyword}`);
    setTone(post.tone);
    setWordCount(mapWordCountOption(post.wordCountLabel));
    setIntent(post.searchIntent);
    setSelectedBrand(post.brand);
    setSourceUrl(post.sourceUrl ?? '');
    setPreviewPostId(null);
    showToast(`Loaded "${post.title}" into SEO composer`);
    window.setTimeout(focusComposerPrompt, 120);
  };

  return (
    <main className="flex-1 relative bg-light-surface p-3 sm:p-6 lg:p-8 pb-36 md:pb-56 max-w-[1360px] w-full mx-auto flex flex-col">
      {seoBlogPosts.length === 0 ? (
        <div className="flex-1 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                SEO Blog Posts
              </h1>
              <p className="mt-1 font-body text-body-md text-light-on-surface-variant text-pretty">
                All generated long-form SEO articles, keyword briefs, and published drafts appear here.
              </p>
            </div>
            <span className="inline-flex self-start sm:self-auto items-center gap-2 rounded-full bg-light-surface-container px-4 py-2 font-body text-label-md text-light-on-surface-variant tabular-nums">
              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{formatEmptyCountLabel(seoBlogPosts.length, 'blog post')}</span>
            </span>
          </div>

          <EmptyStateSection
            compact
            showShortcuts={false}
            icon={<FileText className="w-6 h-6" aria-hidden="true" />}
            title={PAGE_EMPTY_STATE_PRESETS.seoBlogPosts.title}
            description={PAGE_EMPTY_STATE_PRESETS.seoBlogPosts.description}
            primaryAction={{
              label: PAGE_EMPTY_STATE_PRESETS.seoBlogPosts.primaryLabel,
              onClick: focusComposerPrompt,
            }}
            secondaryAction={{
              label: PAGE_EMPTY_STATE_PRESETS.seoBlogPosts.secondaryLabel ?? 'Import Brand URL',
              to: '/brand-creation',
            }}
            ariaLabel="Empty SEO blog posts state"
            testId="seo-blog-empty-state"
          />
        </div>
      ) : (
        <>
          <MobileDeckStatusBar
            badgeLabel={formatMobileDeckCountLabel(
              'SEO Blog Deck',
              seoBlogPosts.length,
              'Post',
              'Posts',
            )}
            actionLabel="New Brief"
            onAction={focusComposerPrompt}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-stretch">
            {seoBlogPosts.map((post) => (
              <SeoBlogPostCard
                key={post.id}
                post={post}
                onPreview={(selected) => setPreviewPostId(selected.id)}
                onPublish={publishSeoBlogPost}
              />
            ))}
          </div>
        </>
      )}

      <SeoBlogComposerDock
        sidebarCollapsed={sidebarCollapsed}
        prompt={prompt}
        onPromptChange={setPrompt}
        sourceUrl={sourceUrl}
        onSourceUrlChange={setSourceUrl}
        tone={tone}
        onToneChange={setTone}
        wordCount={wordCount}
        onWordCountChange={setWordCount}
        intent={intent}
        onIntentChange={setIntent}
        brand={selectedBrand}
        brandOptions={brandOptions}
        onBrandChange={setSelectedBrand}
        isGenerating={isGenerating}
        onSuggestKeywords={handleSuggestKeywords}
        onGenerate={handleGenerate}
      />

      <SeoBlogPreviewModal
        post={previewPost}
        onClose={() => setPreviewPostId(null)}
        onPublish={publishSeoBlogPost}
        onCopyHtml={handleCopyHtml}
        onEditInGenerator={handleEditInGenerator}
      />
    </main>
  );
}

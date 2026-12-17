import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildGeneratedSeoPost,
  buildSeoArticlePreviewData,
  countUnpostedSeoPosts,
  DEFAULT_SEO_PROMPT,
  formatSeoDeckBadge,
  INITIAL_SEO_BLOG_POSTS,
  publishAllSeoPosts,
  publishSeoPostById,
  serializeSeoArticleHtml,
  suggestSeoKeywords,
} from './seoBlog';

describe('seoBlog pure helpers', () => {
  it('provides 6 initial SEO blog posts with 2 already posted and 4 ready to post', () => {
    assert.equal(INITIAL_SEO_BLOG_POSTS.length, 6);
    assert.equal(countUnpostedSeoPosts(INITIAL_SEO_BLOG_POSTS), 4);
    assert.equal(INITIAL_SEO_BLOG_POSTS[1].posted, true);
    assert.equal(INITIAL_SEO_BLOG_POSTS[4].posted, true);
  });

  it('formats the deck badge label with proper pluralization', () => {
    assert.equal(formatSeoDeckBadge(6), 'SEO Blog Deck · 6 Generated Posts');
    assert.equal(formatSeoDeckBadge(1), 'SEO Blog Deck · 1 Generated Post');
    assert.equal(formatSeoDeckBadge(7), 'SEO Blog Deck · 7 Generated Posts');
  });

  it('appends suggested keywords without duplicating them on repeated clicks', () => {
    const first = suggestSeoKeywords(DEFAULT_SEO_PROMPT, 'Comparison', 'Commercial');
    assert.match(first, /keywords: buyer comparison table/i);

    const second = suggestSeoKeywords(first, 'Comparison', 'Commercial');
    assert.equal(second, first);
  });

  it('builds a new SEO blog post reflecting brand, tone, word count, intent, and extracted keyword', () => {
    const generated = buildGeneratedSeoPost({
      prompt: 'Best organic matcha lattes for busy mornings — target keyword: organic matcha latte',
      brand: 'crumb&co',
      tone: 'How-To Guide',
      wordCount: '2,000 words',
      intent: 'Informational',
      existingCount: 6,
      sourceUrl: 'https://crumbandco.com/matcha',
    });

    assert.equal(generated.brand, 'crumb&co');
    assert.equal(generated.keyword, 'organic matcha latte');
    assert.equal(generated.tone, 'How-To Guide');
    assert.equal(generated.searchIntent, 'Informational');
    assert.equal(generated.posted, false);
    assert.match(generated.wordCountLabel, /^2,\d{3} words$/);
    assert.equal(generated.sourceUrl, 'https://crumbandco.com/matcha');
    assert.ok(generated.seoScore >= 90 && generated.seoScore <= 98);
    assert.equal(generated.outline.length, 2);
    assert.ok(generated.slug?.startsWith('/blog/'));
    assert.equal(generated.benchmarks?.length, 3);
  });

  it('resolves article preview fields and safely escapes exported HTML', () => {
    const first = INITIAL_SEO_BLOG_POSTS[0];
    const preview = buildSeoArticlePreviewData(first);

    assert.equal(preview.slug, '/blog/best-lightweight-commuter-ebikes-2027');
    assert.equal(preview.readTimeLabel, '6 min read');
    assert.equal(preview.categoryLabel, 'Buying Guide');
    assert.equal(preview.benchmarks.length, 3);

    const html = serializeSeoArticleHtml({
      ...first,
      fullTitle: 'Best <E-Bikes> & Commuters',
    });
    assert.match(html, /<h1>Best &lt;E-Bikes&gt; &amp; Commuters<\/h1>/);
    assert.match(html, /data-slug="\/blog\/best-lightweight-commuter-ebikes-2027"/);
    assert.match(html, /Quick Spec Benchmarks/);
  });

  it('publishes a single post by ID without mutating the original array', () => {
    const targetId = INITIAL_SEO_BLOG_POSTS[0].id;
    const updated = publishSeoPostById(INITIAL_SEO_BLOG_POSTS, targetId);

    assert.equal(INITIAL_SEO_BLOG_POSTS[0].posted, false);
    assert.equal(updated[0].posted, true);
    assert.equal(countUnpostedSeoPosts(updated), 3);
  });

  it('publishes all remaining unposted posts and reports accurate count', () => {
    const firstPass = publishAllSeoPosts(INITIAL_SEO_BLOG_POSTS);
    assert.equal(firstPass.publishedCount, 4);
    assert.equal(countUnpostedSeoPosts(firstPass.posts), 0);

    const secondPass = publishAllSeoPosts(firstPass.posts);
    assert.equal(secondPass.publishedCount, 0);
  });
});

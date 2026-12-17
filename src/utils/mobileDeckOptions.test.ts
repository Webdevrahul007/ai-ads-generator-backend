import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatImageDeckSummary,
  formatMobileDeckCountLabel,
  formatSeoDeckSummary,
  formatUgcDeckSummary,
  formatVideoDeckSummary,
} from './mobileDeckOptions';

describe('mobileDeckOptions helpers', () => {
  it('formats live summary strings for image, video, ugc, and seo decks', () => {
    assert.equal(
      formatImageDeckSummary({ model: 'Gemini Pro', ratio: '4:5', brand: 'Velo Nord' }),
      'Gemini Pro · 4:5 · Velo Nord',
    );

    assert.equal(
      formatVideoDeckSummary({
        resolution: '1080p',
        duration: '15 Seconds',
        ratio: '9:16',
        brand: 'crumb&co',
      }),
      '1080p · 15s · 9:16 · crumb&co',
    );

    assert.equal(
      formatUgcDeckSummary({
        mode: 'text',
        actorName: 'Maya',
        ratio: '9:16',
        brand: 'Dewy Lab',
      }),
      'Maya · 9:16 · Dewy Lab',
    );

    assert.equal(
      formatUgcDeckSummary({
        mode: 'audio',
        actorName: 'Maya',
        ratio: '4:5',
        brand: 'Dewy Lab',
      }),
      'Audio · Maya · 4:5',
    );

    assert.equal(
      formatSeoDeckSummary({
        tone: 'Editorial',
        wordCount: '1,200 words',
        brand: 'Kindred',
      }),
      'Editorial · 1,200 words · Kindred',
    );
  });

  it('formats mobile deck status pill counts with singular and plural forms', () => {
    assert.equal(
      formatMobileDeckCountLabel('AI Image Deck', 6, 'Ad', 'Ads'),
      'AI Image Deck · 6 Ads',
    );
    assert.equal(
      formatMobileDeckCountLabel('AI Video Deck', 1, 'Ad', 'Ads'),
      'AI Video Deck · 1 Ad',
    );
    assert.equal(
      formatMobileDeckCountLabel('SEO Blog Deck', 6, 'Post', 'Posts'),
      'SEO Blog Deck · 6 Posts',
    );
  });
});

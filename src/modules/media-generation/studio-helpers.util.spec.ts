import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDefaultShotstackTimeline,
  buildFourVariantSpecs,
  buildShareSlug,
  calculateGenerationCreditCost,
  parseAspectRatioDimensions,
  sanitizeSvgCanvasLayers,
} from './studio-helpers.util';

test('parseAspectRatioDimensions computes expected dimensions for all supported ratios', () => {
  assert.deepEqual(parseAspectRatioDimensions('1:1', 1024), { width: 1024, height: 1024 });
  assert.deepEqual(parseAspectRatioDimensions('9:16', 1024), { width: 768, height: 1365 });
  assert.deepEqual(parseAspectRatioDimensions('16:9', 1024), { width: 1365, height: 768 });
  assert.deepEqual(parseAspectRatioDimensions('4:5', 1024), { width: 896, height: 1120 });
  assert.deepEqual(parseAspectRatioDimensions('2:3', 1024), { width: 819, height: 1229 });
});

test('calculateGenerationCreditCost calculates image, video, ugc, and render costs', () => {
  assert.equal(calculateGenerationCreditCost('image', { count: 1 }), 2);
  assert.equal(calculateGenerationCreditCost('image', { count: 2 }), 4);
  assert.equal(calculateGenerationCreditCost('image', { count: 4 }), 6);
  assert.equal(calculateGenerationCreditCost('image', { imageMode: 'remix', count: 1 }), 2);

  assert.equal(calculateGenerationCreditCost('video', { durationSec: 6, resolution: '1080p' }), 8);
  assert.equal(calculateGenerationCreditCost('video', { durationSec: 15, resolution: '1080p' }), 12);
  assert.equal(calculateGenerationCreditCost('video', { durationSec: 30, resolution: '1080p' }), 20);
  assert.equal(calculateGenerationCreditCost('video', { durationSec: 6, resolution: '4k' }), 12);

  assert.equal(calculateGenerationCreditCost('ugc', { variantCount: 1 }), 10);
  assert.equal(calculateGenerationCreditCost('ugc', { variantCount: 4 }), 40);

  assert.equal(calculateGenerationCreditCost('render', { variantCount: 1 }), 4);
  assert.equal(calculateGenerationCreditCost('render', { variantCount: 4 }), 16);
});

test('buildFourVariantSpecs produces 4 distinct marketing angle variants', () => {
  const variants = buildFourVariantSpecs({
    productName: 'GlowSerum',
    brandName: 'Lumiere',
    basePromptOrScript: 'Hydrating vitamin C glow in 7 days.',
  });

  assert.equal(variants.length, 4);
  const angles = new Set(variants.map((v) => v.angleKey));
  assert.equal(angles.size, 4);

  for (let i = 0; i < variants.length; i += 1) {
    assert.equal(variants[i].variantIndex, i);
    assert.ok(variants[i].prompt.includes('Hydrating vitamin C glow'));
    assert.ok(variants[i].scriptText.includes('GlowSerum'));
    assert.ok(variants[i].hookQuote.includes('GlowSerum'));
    assert.ok(variants[i].ctaLabel.length > 0);
  }
});

test('sanitizeSvgCanvasLayers validates geometry, colors, and strips unsafe image URLs', () => {
  const cleaned = sanitizeSvgCanvasLayers([
    {
      id: 'headline',
      type: 'text',
      x: 40,
      y: 80,
      width: 400,
      height: 120,
      text: 'Summer Glow',
      fill: '#FFFFFF',
      fontSize: 48,
      fontFamily: 'Inter; alert(1)',
    },
    {
      id: 'malicious-img',
      type: 'image',
      x: 999999,
      y: -999999,
      width: -20,
      height: 300,
      imageUrl: 'javascript:alert(1)',
      fill: 'url(evil)',
    },
    {
      id: 'ipv6-ssrf-img',
      type: 'image',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      imageUrl: 'https://[::ffff:127.0.0.1]/admin.png',
    },
    {
      id: 'single-label-img',
      type: 'image',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      imageUrl: 'https://redis/internal.png',
    },
    {
      id: 'valid-img',
      type: 'image',
      x: 10,
      y: 10,
      width: 500,
      height: 500,
      imageUrl: 'https://cdn.adcrex.io/img.png',
    },
  ]);

  assert.equal(cleaned.length, 5);
  assert.equal(cleaned[0].fill, '#FFFFFF');
  assert.equal(cleaned[0].fontFamily, 'Inter alert1');
  assert.equal(cleaned[1].imageUrl, undefined);
  assert.equal(cleaned[1].x, 5000);
  assert.equal(cleaned[1].y, -5000);
  assert.equal(cleaned[1].width, 1);
  assert.equal(cleaned[1].fill, '#141414');
  assert.equal(cleaned[2].imageUrl, undefined);
  assert.equal(cleaned[3].imageUrl, undefined);
  assert.equal(cleaned[4].imageUrl, 'https://cdn.adcrex.io/img.png');
});

test('buildDefaultShotstackTimeline escapes HTML and detects image vs video asset', () => {
  const timeline = buildDefaultShotstackTimeline({
    sourceMediaUrl: 'https://cdn.adcrex.io/hero.jpg',
    headline: '<script>alert(1)</script> Big Sale',
    ctaLabel: 'Buy & Save',
    primaryColor: '#101010',
    secondaryColor: 'invalid-color',
    durationSec: 8,
  }) as {
    background: string;
    tracks: Array<{ clips: Array<{ asset: { type: string; html?: string; src?: string } }> }>;
  };

  assert.equal(timeline.background, '#101010');
  const headlineHtml = timeline.tracks[0].clips[0].asset.html ?? '';
  assert.ok(!headlineHtml.includes('<script>'));
  assert.ok(headlineHtml.includes('&lt;script&gt;'));
  assert.ok(headlineHtml.includes('#EB6308'));
  const ctaHtml = timeline.tracks[0].clips[1].asset.html ?? '';
  assert.ok(ctaHtml.includes('Buy &amp; Save'));
  assert.equal(timeline.tracks[1].clips[0].asset.type, 'image');
});

test('buildShareSlug generates unique URL-safe slugs', () => {
  const a = buildShareSlug();
  const b = buildShareSlug();
  assert.ok(a.length >= 8);
  assert.notEqual(a, b);
  assert.match(a, /^[A-Za-z0-9_-]+$/);
});

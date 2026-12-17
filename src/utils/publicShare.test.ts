import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPublicShareUrl,
  buildShareSlugId,
  createPublicShareFromSocialPreview,
  createPublicShareFromUgcPreview,
  DEFAULT_PUBLIC_SHARE_ID,
  formatAdCopyClipboardText,
  formatStageRatioText,
  getShareStageAspectClass,
  resolvePublicShareById,
} from './publicShare';

test('buildShareSlugId creates deterministic clean slug from brand, title, and sourceId', () => {
  const first = buildShareSlugId({
    brand: 'Velo Nord',
    title: 'Hero lifestyle cut',
    sourceId: 'image:img-1',
  });
  const second = buildShareSlugId({
    brand: 'Velo Nord',
    title: 'Hero lifestyle cut',
    sourceId: 'image:img-1',
  });
  assert.equal(first, second);
  assert.match(first, /^velo-nord-hero-lifestyle-cut-[a-z0-9]{4}$/);
});

test('buildPublicShareUrl joins origin and shareId safely', () => {
  assert.equal(
    buildPublicShareUrl('https://app.adcrex.com/', 'velo-nord-spring-26'),
    'https://app.adcrex.com/share/velo-nord-spring-26',
  );
});

test('createPublicShareFromSocialPreview preserves custom copy, headline, and placements', () => {
  const share = createPublicShareFromSocialPreview({
    item: {
      id: 'img-1',
      adType: 'image',
      title: 'Hero lifestyle cut',
      brand: 'Velo Nord',
      image: '/assets/example.jpg',
      ratio: '1:1',
      primaryCopy: 'Original copy',
      bannerHeadline: 'Original headline',
      returnTo: '/ai-image-ads',
    },
    primaryCopy: 'Edited copy for Q2 launch',
    bannerHeadline: '48-Mile Range',
    platform: 'google',
    updatedAt: 'Dec 15, 2026',
  });

  assert.equal(share.brand, 'Velo Nord');
  assert.equal(share.headline, '48-Mile Range');
  assert.equal(share.primaryText, 'Edited copy for Q2 launch');
  assert.equal(share.placements, 'Google Search, YouTube In-Stream, and Demand Gen');
  assert.equal(share.updatedAt, 'Dec 15, 2026');
});

test('createPublicShareFromUgcPreview strips curly quotes from hook headline', () => {
  const share = createPublicShareFromUgcPreview({
    item: {
      id: 'ugc-deck-1',
      title: 'Hanna · Unboxing Hook',
      brand: 'Velo Nord',
      actorName: 'Hanna',
      image: '/assets/ugc.jpg',
      ratio: '9:16',
      duration: '15s',
      hookQuote: '“Stop scrolling if you commute daily”',
      prompt: 'Full script text here.',
      voiceStyle: 'Natural US',
      returnTo: '/ugc-ads',
    },
    selectedPlatforms: ['TikTok', 'Instagram Reels'],
    updatedAt: 'Dec 15, 2026',
  });

  assert.equal(share.adType, 'ugc');
  assert.equal(share.headline, 'Stop scrolling if you commute daily');
  assert.equal(share.primaryText, 'Full script text here.');
  assert.equal(share.placements, 'TikTok, Instagram Reels');
});

test('resolvePublicShareById resolves saved shares, seeded default share, and returns null for unknown IDs', () => {
  const seeded = resolvePublicShareById(DEFAULT_PUBLIC_SHARE_ID, {});
  assert.ok(seeded);
  assert.equal(seeded.campaignTitle, 'Velo Nord — Spring Launch Ads');

  const custom = createPublicShareFromSocialPreview({
    item: {
      id: 'img-2',
      adType: 'image',
      title: 'Studio Pack',
      brand: 'crumb&co',
      image: '/assets/coffee.jpg',
      ratio: '4:5',
      primaryCopy: 'Oat latte at home',
      bannerHeadline: 'Save $5 Daily',
      returnTo: '/ai-image-ads',
    },
    primaryCopy: 'Oat latte at home',
    bannerHeadline: 'Save $5 Daily',
    updatedAt: 'Dec 15, 2026',
  });

  const resolvedSaved = resolvePublicShareById(custom.id, { [custom.id]: custom });
  assert.equal(resolvedSaved?.id, custom.id);
  assert.equal(resolvedSaved?.brand, 'crumb&co');

  const missing = resolvePublicShareById('non-existent-share-999', { [custom.id]: custom });
  assert.equal(missing, null);
});

test('formatAdCopyClipboardText, formatStageRatioText, and getShareStageAspectClass format cleanly', () => {
  assert.equal(
    formatAdCopyClipboardText({
      headline: 'Headline',
      primaryText: 'Body text',
      callToAction: 'Shop Now',
    }),
    'Headline\n\nBody text\n\nCTA: Shop Now',
  );
  assert.equal(formatStageRatioText('9:16', '15s'), '9:16 Vertical · 15s');
  assert.equal(formatStageRatioText('1:1'), '1:1 Square');
  assert.match(getShareStageAspectClass('16:9'), /aspect-video/);
  assert.match(getShareStageAspectClass('9:16'), /aspect-\[9\/16\]/);
});

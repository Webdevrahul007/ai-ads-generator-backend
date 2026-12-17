import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateCreditUsagePercent,
  clampUgcScript,
  countConnectedAccounts,
  cycleBrandKit,
  enhanceImagePrompt,
  enhanceVideoPrompt,
  extractDomainFromUrl,
  filterAvatarDialogItems,
  filterLibraryItems,
  formatBrandDomain,
  formatBrandSocialHandle,
  formatGenerationQueueMeta,
  formatImageBatchMeta,
  formatImageDeckBadge,
  formatScriptCounter,
  formatUgcDeckBadge,
  formatUgcPublishCtaTitle,
  formatVideoBatchMeta,
  formatVideoDeckBadge,
  getBrandMonogram,
  getDefaultSelectedUpgradePlan,
  getGenerationAdTypeLabel,
  getGenerationReturnRoute,
  getGenerationWorkspaceLabel,
  getImageAspectClass,
  getMediaAspectClass,
  getPlanDisplayPrice,
  getSocialPreviewCardMaxWidthClass,
  getSocialPublishCopy,
  getUgcPlacementBadgeLabel,
  getUgcPlatformPillLabel,
  getUgcPreviewFrameMaxWidthClass,
  getUpgradeConfirmLabel,
  getUpgradeDueSummary,
  getUpgradePlanCardPillLabel,
  getUpgradePlanPrice,
  getVideoModalMaxWidthClass,
  isThemePreference,
  MAX_UGC_SCRIPT_LENGTH,
  normalizeShopifyDomain,
  resolveImageAdsView,
  resolveTheme,
  resolveUgcAdsView,
  resolveVideoAdsView,
  toLongVideoDuration,
  toShortVideoDuration,
  toggleAllAccountSelection,
  toggleSavedLibraryItem,
  UPGRADE_DIALOG_PLANS,
  validateLoginInput,
  validateRegistrationInput,
  type LibraryItem,
} from './adStudio.ts';

test('UGC script clamping and character counter formatting', () => {
  const overlong = 'a'.repeat(250);
  const clamped = clampUgcScript(overlong);
  assert.equal(clamped.length, MAX_UGC_SCRIPT_LENGTH);
  assert.equal(formatScriptCounter('Hello world'), '11/200 char');
  assert.equal(formatScriptCounter(overlong), '200/200 char');
});

test('Prompt enhancers append cleanly and avoid duplicate suffixes', () => {
  const enhancedImg = enhanceImagePrompt('Studio e-bike photo.');
  assert.match(enhancedImg, /Meta & IG headline overlay/);
  assert.equal(enhanceImagePrompt(enhancedImg), enhancedImg);

  const enhancedVid = enhanceVideoPrompt('15s vertical ad.');
  assert.match(enhancedVid, /Strong 2-second visual hook/);
  assert.equal(enhanceVideoPrompt(enhancedVid), enhancedVid);
});

test('Brand kit cycling wraps around cleanly', () => {
  const brands = ['Velo Nord', 'crumb&co', 'Dewy Lab', 'Kindred'] as const;
  assert.deepEqual(cycleBrandKit(brands, 0), { nextIndex: 1, brand: 'crumb&co' });
  assert.deepEqual(cycleBrandKit(brands, 3), { nextIndex: 0, brand: 'Velo Nord' });
  assert.deepEqual(cycleBrandKit([], 0), { nextIndex: 0, brand: 'Default' });
});

test('Batch metadata formatting and aspect ratio class mapping', () => {
  assert.equal(formatImageBatchMeta(4, '4:5', 'Dewy Lab'), '4 variations · 4:5 · Dewy Lab');
  assert.equal(
    formatVideoBatchMeta(4, '9:16', '30s', 'Velo Nord'),
    '4 drafts · 9:16 · 30s · Velo Nord',
  );
  assert.equal(getImageAspectClass('1:1'), 'aspect-square');
  assert.equal(getImageAspectClass('4:5'), 'aspect-[4/5]');
  assert.equal(getImageAspectClass('9:16'), 'aspect-[9/16]');
  assert.equal(getImageAspectClass('2:3'), 'aspect-[2/3]');
  assert.equal(getMediaAspectClass('16:9'), 'aspect-video');
  assert.equal(getMediaAspectClass('4:3'), 'aspect-[4/3]');

  assert.equal(getVideoModalMaxWidthClass('16:9'), 'max-w-2xl');
  assert.equal(getVideoModalMaxWidthClass('9:16'), 'max-w-sm');
  assert.equal(getVideoModalMaxWidthClass('1:1'), 'max-w-md');

  assert.equal(getSocialPreviewCardMaxWidthClass('16:9'), 'max-w-[540px]');
  assert.equal(getSocialPreviewCardMaxWidthClass('9:16'), 'max-w-[360px]');
  assert.equal(getSocialPreviewCardMaxWidthClass('1:1'), 'max-w-[460px]');
});

test('Library save toggling and search/type/brand filtering', () => {
  const itemA: LibraryItem = {
    id: 'ad-1',
    type: 'image',
    title: 'Hero lifestyle cut',
    brand: 'Velo Nord',
    channel: 'Meta Feed',
    ratio: '1:1',
    image: 'https://example.com/1.jpg',
    createdAt: '2026-01-01T00:00:00Z',
  };
  const itemB: LibraryItem = {
    id: 'ad-2',
    type: 'video',
    title: '1-hand fold demo',
    brand: 'crumb&co',
    channel: 'YouTube In-Stream',
    ratio: '9:16',
    duration: '15s',
    image: 'https://example.com/2.jpg',
    createdAt: '2026-01-02T00:00:00Z',
  };

  const added = toggleSavedLibraryItem([], itemA);
  assert.equal(added.saved, true);
  assert.equal(added.items.length, 1);

  const addedSecond = toggleSavedLibraryItem(added.items, itemB);
  assert.equal(addedSecond.items.length, 2);

  const filteredByType = filterLibraryItems(addedSecond.items, 'video', '');
  assert.equal(filteredByType.length, 1);
  assert.equal(filteredByType[0].id, 'ad-2');

  const filteredByBrand = filterLibraryItems(addedSecond.items, 'all', '', 'Velo Nord');
  assert.equal(filteredByBrand.length, 1);
  assert.equal(filteredByBrand[0].id, 'ad-1');

  const filteredByQuery = filterLibraryItems(addedSecond.items, 'all', 'velo');
  assert.equal(filteredByQuery.length, 1);
  assert.equal(filteredByQuery[0].id, 'ad-1');

  const removed = toggleSavedLibraryItem(addedSecond.items, itemA);
  assert.equal(removed.saved, false);
  assert.equal(removed.items.length, 1);
});

test('Shopify domain normalization validates and appends .myshopify.com', () => {
  assert.equal(normalizeShopifyDomain('velo-nord'), 'velo-nord.myshopify.com');
  assert.equal(normalizeShopifyDomain('https://crumbco.myshopify.com/admin'), 'crumbco.myshopify.com');
  assert.equal(normalizeShopifyDomain('   '), null);
  assert.equal(normalizeShopifyDomain('invalid shop'), null);
});

test('Choose Avatar dialog filtering matches category and search query', () => {
  const sampleActors = [
    { id: 'hanna', label: 'Hanna · Lifestyle Host', dialogCategory: 'Lifestyle', dialogSubtitle: 'Warm · Home kitchen' },
    { id: 'marcus', label: 'Marcus · Tech Reviewer', dialogCategory: 'Tech & SaaS', dialogSubtitle: 'Crisp · Desk studio' },
    { id: 'priya', label: 'Priya · Skincare Founder', dialogCategory: 'Skincare', dialogSubtitle: 'Natural · Morning light' },
  ];

  assert.equal(filterAvatarDialogItems(sampleActors, 'all', '').length, 3);
  assert.equal(filterAvatarDialogItems(sampleActors, 'Tech & SaaS', '').length, 1);
  assert.equal(filterAvatarDialogItems(sampleActors, 'all', 'kitchen')[0].id, 'hanna');
  assert.equal(filterAvatarDialogItems(sampleActors, 'Skincare', 'desk').length, 0);
});

test('URL domain extraction, credit percentage, pricing toggle, and social account count', () => {
  assert.equal(extractDomainFromUrl('https://www.adcrex.com/pricing'), 'adcrex.com');
  assert.equal(extractDomainFromUrl('   '), 'brand.com');

  assert.equal(calculateCreditUsagePercent(1685, 2500), 67);
  assert.equal(calculateCreditUsagePercent(0, 0), 0);
  assert.equal(calculateCreditUsagePercent(3000, 2500), 100);

  assert.equal(getPlanDisplayPrice(89, 71, 'monthly'), 89);
  assert.equal(getPlanDisplayPrice(89, 71, 'annual'), 71);

  assert.equal(
    countConnectedAccounts([{ connected: true }, { connected: false }, { connected: true }]),
    2,
  );
});

test('Login and registration validation enforces email, password length, and terms acceptance', () => {
  assert.equal(validateLoginInput({ email: 'hanna@velonord.com', password: 'velonord2026' }), null);
  assert.match(validateLoginInput({ email: 'not-an-email', password: 'velonord2026' }) ?? '', /email/i);
  assert.match(validateLoginInput({ email: 'hanna@velonord.com', password: '123' }) ?? '', /password/i);

  assert.equal(
    validateRegistrationInput({
      fullName: 'Hanna Lindholm',
      email: 'hanna@velonord.com',
      password: 'strongpassword',
      acceptedTerms: true,
    }),
    null,
  );
  assert.match(
    validateRegistrationInput({
      fullName: '   ',
      email: 'hanna@velonord.com',
      password: 'strongpassword',
      acceptedTerms: true,
    }) ?? '',
    /full name/i,
  );
  assert.match(
    validateRegistrationInput({
      fullName: 'Hanna Lindholm',
      email: 'hanna@velonord.com',
      password: 'short',
      acceptedTerms: true,
    }) ?? '',
    /8 characters/i,
  );
  assert.match(
    validateRegistrationInput({
      fullName: 'Hanna Lindholm',
      email: 'hanna@velonord.com',
      password: 'strongpassword',
      acceptedTerms: false,
    }) ?? '',
    /terms/i,
  );
});

test('Generation helpers map image, video, and ugc sources to routes and labels', () => {
  assert.equal(getGenerationReturnRoute('image'), '/ai-image-ads');
  assert.equal(getGenerationReturnRoute('video'), '/ai-video-ads');
  assert.equal(getGenerationReturnRoute('ugc'), '/ugc-ads');

  assert.equal(getGenerationWorkspaceLabel('image'), 'AI Image Ads');
  assert.equal(getGenerationWorkspaceLabel('video'), 'AI Video Ads');
  assert.equal(getGenerationWorkspaceLabel('ugc'), 'UGC Ads');

  assert.equal(getGenerationAdTypeLabel('image'), 'image');
  assert.equal(getGenerationAdTypeLabel('video'), 'video');
  assert.equal(getGenerationAdTypeLabel('ugc'), 'UGC');

  assert.equal(formatGenerationQueueMeta(1, 4, '9:16', '15s'), '1 of 4 ready · 9:16 · 15s');
  assert.equal(formatGenerationQueueMeta(1, 4, '1:1'), '1 of 4 ready · 1:1');
});

test('Social Preview helpers format brand domains, monograms, and publish labels', () => {
  assert.equal(formatBrandDomain('Velo Nord'), 'velonord.com');
  assert.equal(formatBrandDomain('crumb&co'), 'crumbco.com');
  assert.equal(formatBrandDomain('   '), 'adcrex.com');

  assert.equal(getBrandMonogram('Velo Nord'), 'V');
  assert.equal(getBrandMonogram('crumb&co'), 'C');
  assert.equal(getBrandMonogram(''), 'A');

  assert.deepEqual(getSocialPublishCopy('facebook'), {
    title: 'Upload to Meta Ads',
    subtitle: 'Publish to Facebook & Instagram',
  });
  assert.deepEqual(getSocialPublishCopy('google'), {
    title: 'Upload to Google Ads',
    subtitle: 'Publish to Google Search & Display',
  });
});

test('Theme resolution maps light, dark, and system preferences accurately', () => {
  assert.equal(isThemePreference('light'), true);
  assert.equal(isThemePreference('dark'), true);
  assert.equal(isThemePreference('system'), true);
  assert.equal(isThemePreference('sepia'), false);

  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('light', false), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('dark', true), 'dark');
  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('system', false), 'light');
});

test('Video ads view resolution gates Full-Screen Deck behind generated video state', () => {
  assert.equal(resolveVideoAdsView(false, 'auto'), 'studio');
  assert.equal(resolveVideoAdsView(false, 'deck'), 'studio');
  assert.equal(resolveVideoAdsView(false, 'studio'), 'studio');

  assert.equal(resolveVideoAdsView(true, 'auto'), 'deck');
  assert.equal(resolveVideoAdsView(true, 'deck'), 'deck');
  assert.equal(resolveVideoAdsView(true, 'studio'), 'studio');

  assert.equal(formatVideoDeckBadge(6), 'AI Video Deck · 6 Generated Ads');
  assert.equal(formatVideoDeckBadge(1), 'AI Video Deck · 1 Generated Ad');

  assert.equal(toLongVideoDuration('6s'), '6 Seconds');
  assert.equal(toLongVideoDuration('15s'), '15 Seconds');
  assert.equal(toLongVideoDuration('30s'), '30 Seconds');
  assert.equal(toShortVideoDuration('6 Seconds'), '6s');
  assert.equal(toShortVideoDuration('15 Seconds'), '15s');
  assert.equal(toShortVideoDuration('30 Seconds'), '30s');
});

test('Image ads view resolution gates Full-Screen Deck behind generated image state', () => {
  assert.equal(resolveImageAdsView(false, 'auto'), 'studio');
  assert.equal(resolveImageAdsView(false, 'deck'), 'studio');
  assert.equal(resolveImageAdsView(false, 'studio'), 'studio');

  assert.equal(resolveImageAdsView(true, 'auto'), 'deck');
  assert.equal(resolveImageAdsView(true, 'deck'), 'deck');
  assert.equal(resolveImageAdsView(true, 'studio'), 'studio');

  assert.equal(formatImageDeckBadge(6), 'AI Image Deck · 6 Generated Ads');
  assert.equal(formatImageDeckBadge(1), 'AI Image Deck · 1 Generated Ad');
});

test('UGC ads view resolution gates Full-Screen Deck behind generated UGC state', () => {
  assert.equal(resolveUgcAdsView(false, 'auto'), 'studio');
  assert.equal(resolveUgcAdsView(false, 'deck'), 'studio');
  assert.equal(resolveUgcAdsView(false, 'studio'), 'studio');

  assert.equal(resolveUgcAdsView(true, 'auto'), 'deck');
  assert.equal(resolveUgcAdsView(true, 'deck'), 'deck');
  assert.equal(resolveUgcAdsView(true, 'studio'), 'studio');

  assert.equal(formatUgcDeckBadge(6), 'UGC Ads Deck · 6 Creator Variations');
  assert.equal(formatUgcDeckBadge(1), 'UGC Ads Deck · 1 Creator Variation');
});

test('UGC Social Preview helpers format handles, platform labels, placement badges, and multi-account publishing state', () => {
  assert.equal(formatBrandSocialHandle('Velo Nord'), 'velonord');
  assert.equal(formatBrandSocialHandle('crumb&co'), 'crumbco');
  assert.equal(formatBrandSocialHandle('   '), 'adcrex');

  assert.equal(getUgcPlatformPillLabel('tiktok'), 'TikTok · For You');
  assert.equal(getUgcPlatformPillLabel('instagram'), 'Instagram · Reels');
  assert.equal(getUgcPlatformPillLabel('youtube'), 'YouTube · Shorts');

  assert.equal(getUgcPlacementBadgeLabel('9:16'), '9:16 Vertical Placement');
  assert.equal(getUgcPlacementBadgeLabel('4:5'), '4:5 Portrait Placement');
  assert.equal(getUgcPlacementBadgeLabel('1:1'), '1:1 Square Placement');
  assert.equal(getUgcPlacementBadgeLabel('16:9'), '16:9 Landscape Placement');

  assert.equal(getUgcPreviewFrameMaxWidthClass('9:16'), 'max-w-[360px]');
  assert.equal(getUgcPreviewFrameMaxWidthClass('16:9'), 'max-w-[640px]');

  assert.equal(formatUgcPublishCtaTitle(0, 'idle'), 'Select an Account to Post');
  assert.equal(formatUgcPublishCtaTitle(1, 'idle'), 'Post to 1 Selected Account');
  assert.equal(formatUgcPublishCtaTitle(3, 'idle'), 'Post to 3 Selected Accounts');
  assert.equal(formatUgcPublishCtaTitle(2, 'posting'), 'Posting...');
  assert.equal(formatUgcPublishCtaTitle(2, 'posted'), 'Posted to 2 Accounts ✓');

  const all = ['tiktok', 'instagram', 'youtube', 'facebook'];
  assert.deepEqual(toggleAllAccountSelection(all, ['tiktok', 'instagram']), all);
  assert.deepEqual(toggleAllAccountSelection(all, all), []);
});

test('Upgrade Plan dialog helpers compute monthly/annual pricing, proration, pill labels, and CTA text', () => {
  assert.equal(UPGRADE_DIALOG_PLANS.length, 3);
  assert.equal(getDefaultSelectedUpgradePlan('starter'), 'growth');
  assert.equal(getDefaultSelectedUpgradePlan('growth'), 'agency');
  assert.equal(getDefaultSelectedUpgradePlan('agency'), 'agency');

  assert.equal(getUpgradePlanPrice('starter', 'monthly'), 39);
  assert.equal(getUpgradePlanPrice('starter', 'annual'), 31);
  assert.equal(getUpgradePlanPrice('growth', 'monthly'), 89);
  assert.equal(getUpgradePlanPrice('growth', 'annual'), 71);
  assert.equal(getUpgradePlanPrice('agency', 'monthly'), 249);
  assert.equal(getUpgradePlanPrice('agency', 'annual'), 199);

  assert.equal(getUpgradePlanCardPillLabel('agency', 'agency', 'growth'), 'Selected Upgrade');
  assert.equal(getUpgradePlanCardPillLabel('agency', 'starter', 'growth'), 'Select Agency');
  assert.equal(getUpgradePlanCardPillLabel('growth', 'agency', 'growth'), 'Current Plan');
  assert.equal(getUpgradePlanCardPillLabel('starter', 'agency', 'growth'), 'Downgrade to Starter');
  assert.equal(getUpgradePlanCardPillLabel('starter', 'starter', 'growth'), 'Selected Starter');

  assert.equal(
    getUpgradeDueSummary('agency', 'growth', 'monthly', 'Jan 8, 2027'),
    'Due today: $160.00 prorated for Agency ($249/mo)',
  );
  assert.equal(
    getUpgradeDueSummary('agency', 'growth', 'annual', 'Jan 8, 2027'),
    'Due today: $128.00 prorated for Agency ($199/mo billed annually)',
  );
  assert.equal(
    getUpgradeDueSummary('starter', 'growth', 'monthly', 'Jan 8, 2027'),
    'Change takes effect on Jan 8, 2027 ($39/mo)',
  );
  assert.equal(
    getUpgradeDueSummary('growth', 'growth', 'annual', 'Jan 8, 2027'),
    'No charge today — remaining on Growth ($71/mo billed annually)',
  );

  assert.equal(getUpgradeConfirmLabel('agency', 'growth', false), 'Upgrade to Agency');
  assert.equal(getUpgradeConfirmLabel('starter', 'growth', false), 'Switch to Starter');
  assert.equal(getUpgradeConfirmLabel('growth', 'growth', false), 'Keep Growth Plan');
  assert.equal(getUpgradeConfirmLabel('agency', 'growth', true), 'Plan Updated!');
});


import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdsUploadSeedFromCreative,
  DASHBOARD_PUBLIC_ADS,
  DASHBOARD_RECENT_CREATIVES,
  filterDashboardPublicAds,
  getDashboardAnalytics,
  getDashboardPublicAdCounts,
  INITIAL_DASHBOARD_PLATFORMS,
  publicAdToCreativeItem,
  toggleDashboardPlatform,
} from './dashboardOverview';

test('getDashboardAnalytics returns exact KPI metrics for 7d, 30d, and 90d', () => {
  const week = getDashboardAnalytics('7d');
  assert.equal(week.timeframe, '7d');
  assert.equal(week.kpis[0].value, '38,420');
  assert.equal(week.kpis[1].value, '3,410');
  assert.equal(week.kpis[2].value, '9.4%');
  assert.equal(week.kpis[3].value, '492');

  const month = getDashboardAnalytics('30d');
  assert.equal(month.timeframe, '30d');
  assert.equal(month.kpis[0].value, '142,850');
  assert.equal(month.kpis[3].value, '1,840');

  const quarter = getDashboardAnalytics('90d');
  assert.equal(quarter.timeframe, '90d');
  assert.equal(quarter.kpis[0].value, '418,900');
  assert.equal(quarter.kpis[3].value, '5,310');
});

test('getDashboardAnalytics falls back to 30d for unknown timeframe values', () => {
  const fallback = getDashboardAnalytics('365d');
  assert.equal(fallback.timeframe, '30d');
  assert.equal(fallback.kpis[0].value, '142,850');
});

test('toggleDashboardPlatform toggles only the targeted platform immutably', () => {
  const pausedMeta = toggleDashboardPlatform(INITIAL_DASHBOARD_PLATFORMS, 'meta');
  assert.equal(pausedMeta[0].active, false);
  assert.equal(pausedMeta[1].active, true);
  assert.equal(INITIAL_DASHBOARD_PLATFORMS[0].active, true);

  const resumedMeta = toggleDashboardPlatform(pausedMeta, 'meta');
  assert.equal(resumedMeta[0].active, true);
});

test('buildAdsUploadSeedFromCreative maps creative preview to AdsUploadSeed', () => {
  const creative = DASHBOARD_RECENT_CREATIVES[0];
  const seed = buildAdsUploadSeedFromCreative(creative);
  assert.equal(seed.adName, 'UGC Video Ad');
  assert.equal(seed.brand, 'AdCrex');
  assert.equal(seed.mediaUrl, creative.image);
  assert.equal(seed.returnTo, '/');
  assert.ok(seed.primaryText.length > 10);
});

test('filterDashboardPublicAds filters by image, video, ugc, and all cleanly', () => {
  const allAds = filterDashboardPublicAds(DASHBOARD_PUBLIC_ADS, 'all');
  const imageAds = filterDashboardPublicAds(DASHBOARD_PUBLIC_ADS, 'image');
  const videoAds = filterDashboardPublicAds(DASHBOARD_PUBLIC_ADS, 'video');
  const ugcAds = filterDashboardPublicAds(DASHBOARD_PUBLIC_ADS, 'ugc');

  assert.equal(allAds.length, 12);
  assert.equal(imageAds.length, 4);
  assert.equal(videoAds.length, 4);
  assert.equal(ugcAds.length, 4);
  assert.ok(imageAds.every((item) => item.format === 'image'));
  assert.ok(videoAds.every((item) => item.format === 'video'));
  assert.ok(ugcAds.every((item) => item.format === 'ugc'));
});

test('getDashboardPublicAdCounts computes accurate per-format totals', () => {
  const counts = getDashboardPublicAdCounts(DASHBOARD_PUBLIC_ADS);
  assert.deepEqual(counts, { all: 12, image: 4, video: 4, ugc: 4 });
});

test('publicAdToCreativeItem converts public image and video/ugc ads for preview modal', () => {
  const imageAd = DASHBOARD_PUBLIC_ADS.find((item) => item.format === 'image')!;
  const ugcAd = DASHBOARD_PUBLIC_ADS.find((item) => item.format === 'ugc')!;

  const imageCreative = publicAdToCreativeItem(imageAd);
  assert.equal(imageCreative.isVideo, false);
  assert.equal(imageCreative.title, imageAd.title);
  assert.match(imageCreative.subtitle, /Public Image Ad/);

  const ugcCreative = publicAdToCreativeItem(ugcAd);
  assert.equal(ugcCreative.isVideo, true);
  assert.equal(ugcCreative.brand, ugcAd.brand);
  assert.match(ugcCreative.subtitle, /Public UGC Ad/);
});

test('DASHBOARD_AD_FORMATS provides 3 format cards with badges, images, and studio routes', async () => {
  const { DASHBOARD_AD_FORMATS } = await import('./dashboardOverview');
  assert.equal(DASHBOARD_AD_FORMATS.length, 3);
  assert.deepEqual(
    DASHBOARD_AD_FORMATS.map((f) => ({ id: f.id, to: f.to, badge: f.badgeLabel })),
    [
      { id: 'ugc', to: '/ugc-ads', badge: 'UGC · 15s' },
      { id: 'video', to: '/ai-video-ads', badge: 'Video · 20s' },
      { id: 'image', to: '/ai-image-ads', badge: 'Image · 1:1' },
    ],
  );
  assert.equal(DASHBOARD_AD_FORMATS[0].recommended, true);
  assert.ok(DASHBOARD_AD_FORMATS.every((f) => Boolean(f.image)));
});

test('DASHBOARD_BRAND_SWATCHES defines 4 brand color circles matching AdCrex palette', async () => {
  const { DASHBOARD_BRAND_SWATCHES } = await import('./dashboardOverview');
  assert.equal(DASHBOARD_BRAND_SWATCHES.length, 4);
  assert.deepEqual(
    DASHBOARD_BRAND_SWATCHES.map((s) => s.id),
    ['ink', 'coral', 'butter', 'cream'],
  );
});


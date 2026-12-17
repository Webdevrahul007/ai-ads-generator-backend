import { MEDIA_URLS } from '../assets/mediaUrls';
import type { AdsUploadSeed } from './adsUpload';

export type DashboardTimeframe = '7d' | '30d' | '90d';

export interface DashboardBrandSwatch {
  id: string;
  title: string;
  className: string;
}

export interface DashboardBrandTag {
  label: string;
  highlighted?: boolean;
}

export interface DashboardAdFormatCard {
  id: 'ugc' | 'video' | 'image';
  title: string;
  description: string;
  ctaLabel: string;
  to: '/ugc-ads' | '/ai-video-ads' | '/ai-image-ads';
  image: string;
  imageAlt: string;
  badgeLabel: string;
  recommended?: boolean;
  cardClass: string;
  ctaVariant: 'primary-yellow' | 'primary-dark';
}

export interface DashboardCreativeBadge {
  label: string;
  tone: 'mint' | 'blue' | 'yellow' | 'pink';
}

export interface DashboardCreativeItem {
  id: string;
  title: string;
  subtitle: string;
  brand: string;
  primaryCopy: string;
  image: string;
  isVideo: boolean;
  badges: readonly DashboardCreativeBadge[];
}

export type DashboardPlatformId = 'meta' | 'google';

export interface DashboardPlatformConnection {
  id: DashboardPlatformId;
  name: string;
  connectedSubtitle: string;
  pausedSubtitle: string;
  iconBgClass: string;
  active: boolean;
}

export interface DashboardKpiMetric {
  id: 'reach' | 'clicks' | 'engagement' | 'conversions';
  label: string;
  value: string;
  delta: string;
}

export interface DashboardAnalyticsSnapshot {
  timeframe: DashboardTimeframe;
  label: string;
  trendLabel: string;
  kpis: readonly DashboardKpiMetric[];
  metaLinePath: string;
  metaAreaPath: string;
  googleLinePath: string;
  googleAreaPath: string;
}

export const DASHBOARD_BRAND_SWATCHES: readonly DashboardBrandSwatch[] = [
  { id: 'ink', title: 'Charcoal Ink', className: 'bg-[#141414]' },
  { id: 'coral', title: 'AdCrex Coral', className: 'bg-[#EB6308]' },
  { id: 'butter', title: 'Butter Yellow', className: 'bg-[#FFE27A]' },
  { id: 'cream', title: 'Warm Cream', className: 'bg-[#FAF8F4]' },
];

export const DASHBOARD_BRAND_TAGS: readonly DashboardBrandTag[] = [
  { label: 'SaaS' },
  { label: 'eCommerce' },
  { label: 'Advertising' },
  { label: 'AI Driven', highlighted: true },
];

export const DASHBOARD_AD_FORMATS: readonly DashboardAdFormatCard[] = [
  {
    id: 'ugc',
    title: 'User-Generated Content',
    description: 'Generate authentic, UGC-style video ads that convert.',
    ctaLabel: 'Create UGC Ads',
    to: '/ugc-ads',
    image: MEDIA_URLS.IMG_1,
    imageAlt: 'Smiling creator filming an outdoor UGC video ad',
    badgeLabel: 'UGC · 15s',
    recommended: true,
    cardClass:
      'bg-[#FFF9DF] dark:bg-pastel-yellow border-2 border-light-primary',
    ctaVariant: 'primary-yellow',
  },
  {
    id: 'video',
    title: 'AI Video Ads',
    description:
      'Create cinematic, high-converting product videos with voiceovers.',
    ctaLabel: 'Create Video Ads',
    to: '/ai-video-ads',
    image: MEDIA_URLS.IMG_14,
    imageAlt: 'Sunlit commuter electric bike featured in AI video ad preview',
    badgeLabel: 'Video · 20s',
    cardClass:
      'bg-[#EEF5FF] dark:bg-pastel-blue border border-pastel-blue-deep/75 dark:border-pastel-blue-deep',
    ctaVariant: 'primary-dark',
  },
  {
    id: 'image',
    title: 'AI Image Ads',
    description:
      'Generate stunning image & carousel ads with AI-driven visuals.',
    ctaLabel: 'Create Image Ads',
    to: '/ai-image-ads',
    image: MEDIA_URLS.IMG_18,
    imageAlt: 'Warm sunlit cafe pastry and latte featured in AI image ad preview',
    badgeLabel: 'Image · 1:1',
    cardClass:
      'bg-[#FFF0F6] dark:bg-pastel-pink border border-pastel-pink-deep/75 dark:border-pastel-pink-deep',
    ctaVariant: 'primary-dark',
  },
];

export const DASHBOARD_RECENT_CREATIVES: readonly DashboardCreativeItem[] = [
  {
    id: 'dash-creative-ugc',
    title: 'UGC Video Ad',
    subtitle: 'Authentic UGC Video · 15s',
    brand: 'AdCrex',
    primaryCopy:
      'Authentic creator-led 15s UGC hook engineered for thumb-stopping paid social conversions.',
    image: MEDIA_URLS.IMG_3,
    isVideo: true,
    badges: [{ label: 'Ready', tone: 'mint' }],
  },
  {
    id: 'dash-creative-video',
    title: 'AI Video Ad',
    subtitle: 'Cinematic · Grow Your Brand in 1 Click',
    brand: 'AdCrex',
    primaryCopy:
      'Cinematic product motion creative built to scale Meta Ads and paid social campaigns in one click.',
    image: MEDIA_URLS.IMG_14,
    isVideo: true,
    badges: [
      { label: 'Meta', tone: 'blue' },
      { label: 'Ads', tone: 'yellow' },
    ],
  },
  {
    id: 'dash-creative-image',
    title: 'AI Image Ad',
    subtitle: 'High-end Graphic Smarter with AI',
    brand: 'AdCrex',
    primaryCopy:
      'High-converting static graphic and carousel creative optimized for Instagram and Facebook placements.',
    image: MEDIA_URLS.IMG_18,
    isVideo: false,
    badges: [
      { label: 'IG', tone: 'pink' },
      { label: 'FB', tone: 'blue' },
    ],
  },
];

export const INITIAL_DASHBOARD_PLATFORMS: readonly DashboardPlatformConnection[] = [
  {
    id: 'meta',
    name: 'Meta Ads',
    connectedSubtitle: 'FB & IG · Connected',
    pausedSubtitle: 'FB & IG · Paused',
    iconBgClass: 'bg-pastel-blue',
    active: true,
  },
  {
    id: 'google',
    name: 'Google Ads',
    connectedSubtitle: 'Connected',
    pausedSubtitle: 'Paused',
    iconBgClass: 'bg-pastel-yellow',
    active: true,
  },
];

export const DASHBOARD_TIMEFRAME_OPTIONS: readonly {
  value: DashboardTimeframe;
  label: string;
}[] = [
  { value: '30d', label: 'Last 30 Days' },
  { value: '7d', label: 'Last 7 Days' },
  { value: '90d', label: 'Last 90 Days' },
];

const ANALYTICS_BY_TIMEFRAME: Record<DashboardTimeframe, DashboardAnalyticsSnapshot> = {
  '7d': {
    timeframe: '7d',
    label: 'Last 7 Days',
    trendLabel: 'Trending Up',
    kpis: [
      { id: 'reach', label: 'Total Reach', value: '38,420', delta: '+14.8%' },
      { id: 'clicks', label: 'Ad Clicks', value: '3,410', delta: '+11.2%' },
      { id: 'engagement', label: 'Engagement Rate', value: '9.4%', delta: '+6.1%' },
      { id: 'conversions', label: 'Conversions', value: '492', delta: '+19.5%' },
    ],
    metaLinePath:
      'M 0 96 C 60 88, 105 80, 155 74 C 210 68, 250 56, 300 44 C 350 32, 385 28, 420 20',
    metaAreaPath:
      'M 0 96 C 60 88, 105 80, 155 74 C 210 68, 250 56, 300 44 C 350 32, 385 28, 420 20 L 420 105 L 0 105 Z',
    googleLinePath:
      'M 0 101 C 65 96, 120 90, 175 86 C 225 82, 265 72, 320 64 C 365 56, 395 48, 420 40',
    googleAreaPath:
      'M 0 101 C 65 96, 120 90, 175 86 C 225 82, 265 72, 320 64 C 365 56, 395 48, 420 40 L 420 105 L 0 105 Z',
  },
  '30d': {
    timeframe: '30d',
    label: 'Last 30 Days',
    trendLabel: 'Trending Up',
    kpis: [
      { id: 'reach', label: 'Total Reach', value: '142,850', delta: '+34.2%' },
      { id: 'clicks', label: 'Ad Clicks', value: '12,420', delta: '+28.7%' },
      { id: 'engagement', label: 'Engagement Rate', value: '8.9%', delta: '+18.4%' },
      { id: 'conversions', label: 'Conversions', value: '1,840', delta: '+41.2%' },
    ],
    metaLinePath:
      'M 0 100 C 55 82, 95 72, 145 78 C 195 84, 235 45, 290 42 C 340 39, 375 26, 420 12',
    metaAreaPath:
      'M 0 100 C 55 82, 95 72, 145 78 C 195 84, 235 45, 290 42 C 340 39, 375 26, 420 12 L 420 105 L 0 105 Z',
    googleLinePath:
      'M 0 102 C 60 95, 110 88, 165 82 C 220 76, 260 64, 315 58 C 365 52, 390 44, 420 32',
    googleAreaPath:
      'M 0 102 C 60 95, 110 88, 165 82 C 220 76, 260 64, 315 58 C 365 52, 390 44, 420 32 L 420 105 L 0 105 Z',
  },
  '90d': {
    timeframe: '90d',
    label: 'Last 90 Days',
    trendLabel: 'Trending Up',
    kpis: [
      { id: 'reach', label: 'Total Reach', value: '418,900', delta: '+62.4%' },
      { id: 'clicks', label: 'Ad Clicks', value: '36,750', delta: '+51.9%' },
      { id: 'engagement', label: 'Engagement Rate', value: '8.6%', delta: '+29.3%' },
      { id: 'conversions', label: 'Conversions', value: '5,310', delta: '+74.6%' },
    ],
    metaLinePath:
      'M 0 103 C 50 92, 95 66, 150 62 C 205 58, 250 38, 305 28 C 350 20, 385 14, 420 8',
    metaAreaPath:
      'M 0 103 C 50 92, 95 66, 150 62 C 205 58, 250 38, 305 28 C 350 20, 385 14, 420 8 L 420 105 L 0 105 Z',
    googleLinePath:
      'M 0 104 C 55 96, 110 82, 165 72 C 220 62, 265 48, 320 40 C 365 34, 392 28, 420 22',
    googleAreaPath:
      'M 0 104 C 55 96, 110 82, 165 72 C 220 62, 265 48, 320 40 C 365 34, 392 28, 420 22 L 420 105 L 0 105 Z',
  },
};

export function getDashboardAnalytics(timeframe: string): DashboardAnalyticsSnapshot {
  if (timeframe === '7d' || timeframe === '30d' || timeframe === '90d') {
    return ANALYTICS_BY_TIMEFRAME[timeframe];
  }
  return ANALYTICS_BY_TIMEFRAME['30d'];
}

export function toggleDashboardPlatform(
  platforms: readonly DashboardPlatformConnection[],
  platformId: DashboardPlatformId,
): DashboardPlatformConnection[] {
  return platforms.map((item) =>
    item.id === platformId ? { ...item, active: !item.active } : item,
  );
}

export function buildAdsUploadSeedFromCreative(
  creative: DashboardCreativeItem,
): AdsUploadSeed {
  return {
    adName: creative.title,
    brand: creative.brand,
    primaryText: creative.primaryCopy,
    mediaUrl: creative.image,
    destinationUrl: 'https://www.adcrex.com',
    accountLabel: 'Meta Ads · #48219',
    returnTo: '/',
  };
}

export type DashboardPublicAdFormat = 'image' | 'video' | 'ugc';
export type DashboardPublicAdCategory = 'all' | DashboardPublicAdFormat;

export interface DashboardPublicAdItem {
  id: string;
  format: DashboardPublicAdFormat;
  title: string;
  brand: string;
  ratio: string;
  duration?: string;
  platformTag: string;
  primaryCopy: string;
  image: string;
  studioRoute: '/ai-image-ads' | '/ai-video-ads' | '/ugc-ads';
}

export interface DashboardPublicAdTab {
  id: DashboardPublicAdCategory;
  label: string;
}

export const DASHBOARD_PUBLIC_AD_TABS: readonly DashboardPublicAdTab[] = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Image Ads' },
  { id: 'video', label: 'Video Ads' },
  { id: 'ugc', label: 'UGC Ads' },
];

export const DASHBOARD_PUBLIC_ADS: readonly DashboardPublicAdItem[] = [
  // Public Image Ads (4)
  {
    id: 'pub-img-1',
    format: 'image',
    title: 'Sunlit Commuter Hero',
    brand: 'Velo Nord',
    ratio: '1:1',
    platformTag: 'Meta · IG',
    primaryCopy:
      'Clean studio lifestyle hero featuring the 24-lb commuter e-bike with sunlit editorial lighting and crisp offer copy.',
    image: MEDIA_URLS.IMG_17,
    studioRoute: '/ai-image-ads',
  },
  {
    id: 'pub-img-2',
    format: 'image',
    title: 'Cafe vs Home Pour',
    brand: 'crumb&co',
    ratio: '4:5',
    platformTag: 'IG · FB',
    primaryCopy:
      'High-contrast iced oat latte price comparison layout built for thumb-stopping Instagram feed conversions.',
    image: MEDIA_URLS.IMG_18,
    studioRoute: '/ai-image-ads',
  },
  {
    id: 'pub-img-3',
    format: 'image',
    title: 'Travertine Glow Flatlay',
    brand: 'Dewy Lab',
    ratio: '1:1',
    platformTag: 'Meta · Pin',
    primaryCopy:
      'Minimalist 15% Vitamin C serum flatlay on warm travertine stone with soft morning daylight and 7-day glow proof.',
    image: MEDIA_URLS.IMG_19,
    studioRoute: '/ai-image-ads',
  },
  {
    id: 'pub-img-4',
    format: 'image',
    title: 'Linen Travel Lookbook',
    brand: 'Kindred',
    ratio: '2:3',
    platformTag: 'IG · Shop',
    primaryCopy:
      'Warm editorial apparel lookbook highlighting wrinkle-free travel tailoring with high-clarity retail callouts.',
    image: MEDIA_URLS.IMG_16,
    studioRoute: '/ai-image-ads',
  },

  // Public Video Ads (4)
  {
    id: 'pub-vid-1',
    format: 'video',
    title: '1-Hand Train Fold Reel',
    brand: 'Velo Nord',
    ratio: '9:16',
    duration: '6s',
    platformTag: 'Reels · TikTok',
    primaryCopy:
      '6-second rapid commuter fold demo stepping onto a morning train with punchy kinetic offer captions.',
    image: MEDIA_URLS.IMG_TRAIN_FOLD,
    studioRoute: '/ai-video-ads',
  },
  {
    id: 'pub-vid-2',
    format: 'video',
    title: 'Creator POV City Ride',
    brand: 'Velo Nord',
    ratio: '9:16',
    duration: '15s',
    platformTag: 'TikTok · Shorts',
    primaryCopy:
      'First-person sunlit commute POV gliding past morning traffic with a 48-mile range endcard CTA.',
    image: MEDIA_URLS.IMG_POV_RIDE,
    studioRoute: '/ai-video-ads',
  },
  {
    id: 'pub-vid-3',
    format: 'video',
    title: 'Citrus Botanical Splash',
    brand: 'Fizzwell',
    ratio: '9:16',
    duration: '15s',
    platformTag: 'Meta · TikTok',
    primaryCopy:
      'High-speed sparkling yuzu botanical pour with crisp macro motion and zero-sugar afternoon refresh hook.',
    image: MEDIA_URLS.IMG_15,
    studioRoute: '/ai-video-ads',
  },
  {
    id: 'pub-vid-4',
    format: 'video',
    title: 'Botanical Serum Macro',
    brand: 'Dewy Lab',
    ratio: '9:16',
    duration: '15s',
    platformTag: 'IG · Reels',
    primaryCopy:
      'Slow-motion morning serum drop reveal shot in natural window light with dermatologist-tested trust badges.',
    image: MEDIA_URLS.IMG_11,
    studioRoute: '/ai-video-ads',
  },

  // Public UGC Ads (4)
  {
    id: 'pub-ugc-1',
    format: 'ugc',
    title: 'Marcus · Desk Tech Review',
    brand: 'Velo Nord',
    ratio: '9:16',
    duration: '15s',
    platformTag: 'TikTok · UGC',
    primaryCopy:
      '“I tested five folding e-bikes this month—only Velo Nord weighs 24 pounds and clears 48 miles on one charge.”',
    image: MEDIA_URLS.IMG_5,
    studioRoute: '/ugc-ads',
  },
  {
    id: 'pub-ugc-2',
    format: 'ugc',
    title: 'Priya · 7-Day Glow Routine',
    brand: 'Dewy Lab',
    ratio: '9:16',
    duration: '15s',
    platformTag: 'IG · UGC',
    primaryCopy:
      '“My dermatologist told me to stop layering 5 serums. One drop of 15% Vitamin C gave me this morning glow in 7 days.”',
    image: MEDIA_URLS.IMG_6,
    studioRoute: '/ugc-ads',
  },
  {
    id: 'pub-ugc-3',
    format: 'ugc',
    title: 'Lukas · Street Commuter Hook',
    brand: 'Velo Nord',
    ratio: '9:16',
    duration: '15s',
    platformTag: 'Reels · UGC',
    primaryCopy:
      '“I ditched my morning subway transfer for a 24-pound e-bike that folds in three seconds—zero sweat.”',
    image: MEDIA_URLS.IMG_4,
    studioRoute: '/ugc-ads',
  },
  {
    id: 'pub-ugc-4',
    format: 'ugc',
    title: 'Nia · Home Cafe Comparison',
    brand: 'crumb&co',
    ratio: '9:16',
    duration: '15s',
    platformTag: 'TikTok · UGC',
    primaryCopy:
      '“Stop scrolling if you spend $6 every morning on iced oat lattes—here is how I pour the same cup at home for 95 cents.”',
    image: MEDIA_URLS.IMG_7,
    studioRoute: '/ugc-ads',
  },
];

export function filterDashboardPublicAds(
  items: readonly DashboardPublicAdItem[],
  category: DashboardPublicAdCategory,
): DashboardPublicAdItem[] {
  if (category === 'all') {
    return [...items];
  }
  return items.filter((item) => item.format === category);
}

export function getDashboardPublicAdCounts(
  items: readonly DashboardPublicAdItem[],
): Record<DashboardPublicAdCategory, number> {
  const counts: Record<DashboardPublicAdCategory, number> = {
    all: items.length,
    image: 0,
    video: 0,
    ugc: 0,
  };
  for (const item of items) {
    counts[item.format] += 1;
  }
  return counts;
}

export function publicAdToCreativeItem(
  item: DashboardPublicAdItem,
): DashboardCreativeItem {
  const formatLabel =
    item.format === 'image'
      ? 'Public Image Ad'
      : item.format === 'video'
        ? 'Public Video Ad'
        : 'Public UGC Ad';
  const subtitleParts = [item.brand, item.ratio, item.duration].filter(Boolean);
  const badgeTone: DashboardCreativeBadge['tone'] =
    item.format === 'image'
      ? 'pink'
      : item.format === 'video'
        ? 'yellow'
        : 'blue';

  return {
    id: item.id,
    title: item.title,
    subtitle: `${formatLabel} · ${subtitleParts.join(' · ')}`,
    brand: item.brand,
    primaryCopy: item.primaryCopy,
    image: item.image,
    isVideo: item.format !== 'image',
    badges: [{ label: formatLabel, tone: badgeTone }],
  };
}


export const STORAGE_KEYS = {
  library: 'adcrex_library_v2',
  brandKits: 'adcrex_brand_kits_v3',
  products: 'adcrex_products_v2',
  socialAccounts: 'adcrex_social_v1',
  trackingDefaults: 'adcrex_tracking_v1',
  subscription: 'adcrex_subscription_v1',
  userProfile: 'adcrex_profile_v1',
  notificationPrefs: 'adcrex_notifications_v1',
  shopify: 'adcrex_shopify_v1',
  language: 'adcrex_language_v1',
  theme: 'adcrex_theme_v1',
  hasGeneratedVideoAds: 'adcrex_has_generated_video_ads_v1',
  videoDeck: 'adcrex_video_deck_v2',
  hasGeneratedImageAds: 'adcrex_has_generated_image_ads_v1',
  imageDeck: 'adcrex_image_deck_v1',
  hasGeneratedUgcAds: 'adcrex_has_generated_ugc_ads_v1',
  ugcDeck: 'adcrex_ugc_deck_v2',
  imageCanvasLayers: 'adcrex_image_canvas_layers_v1',
  socialPreview: 'adcrex_social_preview_v1',
  ugcSocialPreview: 'adcrex_ugc_social_preview_v1',
  seoBlogPosts: 'adcrex_seo_blog_posts_v2',
  trackedCompetitors: 'adcrex_tracked_competitors_v1',
  competitorAds: 'adcrex_competitor_ads_v1',
  publishedAds: 'adcrex_published_ads_v1',
  adsUploadSeed: 'adcrex_ads_upload_seed_v1',
  lastPurchaseOutcome: 'adcrex_last_purchase_outcome_v1',
  publicShares: 'adcrex_public_shares_v1',
} as const;

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

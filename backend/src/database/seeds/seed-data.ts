import type {
  AdminSettingCategory,
  ProviderCapability,
  ProviderHealthStatus,
} from '../entities/platform-admin.entities';

export interface ProviderSeedItem {
  slug: string;
  displayName: string;
  capability: ProviderCapability;
  isEnabled: boolean;
  priority: number;
  healthStatus: ProviderHealthStatus;
  baseUrl: string;
  rateLimitRpm: number;
  timeoutMs: number;
  supportsFallback: boolean;
  fallbackProviderSlug: string | null;
  description: string;
}

export interface ProviderSettingSeedItem {
  providerSlug: string;
  settingKey: string;
  settingValueJson: unknown;
  isSecret: boolean;
  environment: string;
}

export interface FeatureFlagSeedItem {
  flagKey: string;
  name: string;
  description: string;
  isEnabled: boolean;
  rolloutPct: number;
  rulesJson: Record<string, unknown> | null;
}

export interface PricingPlanSeedItem {
  slug: 'starter' | 'growth' | 'agency';
  name: string;
  subtitle: string;
  monthlyPriceCents: number;
  annualPriceCents: number;
  monthlyCredits: number;
  creditsBadge: string;
  featuresJson: string[];
  isHighlighted: boolean;
  isActive: boolean;
  stripeMonthlyPriceId: string | null;
  stripeAnnualPriceId: string | null;
  sortOrder: number;
}

export interface AdminSettingSeedItem {
  settingKey: string;
  category: AdminSettingCategory;
  valueJson: unknown;
  description: string;
  isPublic: boolean;
}

export const PROVIDERS_SEED: ProviderSeedItem[] = [
  {
    slug: 'nano_banana',
    displayName: 'Nano Banana',
    capability: 'image',
    isEnabled: true,
    priority: 10,
    healthStatus: 'healthy',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    rateLimitRpm: 120,
    timeoutMs: 45000,
    supportsFallback: true,
    fallbackProviderSlug: 'flux',
    description:
      'Primary fast photorealistic image and product-shot generation provider (Gemini / Nano Banana).',
  },
  {
    slug: 'flux',
    displayName: 'Flux (Black Forest Labs)',
    capability: 'image',
    isEnabled: true,
    priority: 20,
    healthStatus: 'healthy',
    baseUrl: 'https://api.bfl.ml/v1',
    rateLimitRpm: 90,
    timeoutMs: 60000,
    supportsFallback: true,
    fallbackProviderSlug: 'nano_banana',
    description: 'High-fidelity Flux Pro / Dev image generation and remix fallback provider.',
  },
  {
    slug: 'fal_ai',
    displayName: 'Fal.ai Video',
    capability: 'video',
    isEnabled: true,
    priority: 10,
    healthStatus: 'healthy',
    baseUrl: 'https://queue.fal.run',
    rateLimitRpm: 45,
    timeoutMs: 180000,
    supportsFallback: false,
    fallbackProviderSlug: null,
    description: 'Asynchronous AI video generation via Fal.ai queue models (6s/15s/30s).',
  },
  {
    slug: 'shotstack',
    displayName: 'Shotstack Studio Render',
    capability: 'render',
    isEnabled: true,
    priority: 10,
    healthStatus: 'healthy',
    baseUrl: 'https://api.shotstack.io/v1',
    rateLimitRpm: 60,
    timeoutMs: 180000,
    supportsFallback: false,
    fallbackProviderSlug: null,
    description:
      'Multi-variant template video-to-ad compositing, captions, and brand endcard rendering.',
  },
  {
    slug: 'heygen',
    displayName: 'HeyGen',
    capability: 'ugc',
    isEnabled: true,
    priority: 10,
    healthStatus: 'healthy',
    baseUrl: 'https://api.heygen.com/v2',
    rateLimitRpm: 30,
    timeoutMs: 240000,
    supportsFallback: true,
    fallbackProviderSlug: 'creatify',
    description: 'Primary AI UGC talking-head avatar and lip-sync generation provider.',
  },
  {
    slug: 'creatify',
    displayName: 'Creatify',
    capability: 'ugc',
    isEnabled: true,
    priority: 20,
    healthStatus: 'healthy',
    baseUrl: 'https://api.creatify.ai/api',
    rateLimitRpm: 30,
    timeoutMs: 240000,
    supportsFallback: true,
    fallbackProviderSlug: 'heygen',
    description: 'Secondary AI UGC actor & URL-to-UGC video ad generation and fallback provider.',
  },
  {
    slug: 'gemini',
    displayName: 'Google Gemini LLM',
    capability: 'llm',
    isEnabled: true,
    priority: 10,
    healthStatus: 'healthy',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    rateLimitRpm: 180,
    timeoutMs: 30000,
    supportsFallback: false,
    fallbackProviderSlug: null,
    description: 'Prompt enhancement, brand URL extraction, UGC script hooks, and SEO blog writer.',
  },
];

export const PROVIDER_SETTINGS_SEED: ProviderSettingSeedItem[] = [
  {
    providerSlug: 'nano_banana',
    settingKey: 'default_model',
    settingValueJson: { model: 'gemini-2.5-flash-image', proModel: 'gemini-3-pro-image-preview' },
    isSecret: false,
    environment: 'all',
  },
  {
    providerSlug: 'nano_banana',
    settingKey: 'supported_ratios',
    settingValueJson: ['1:1', '4:5', '9:16', '16:9', '2:3'],
    isSecret: false,
    environment: 'all',
  },
  {
    providerSlug: 'flux',
    settingKey: 'default_model',
    settingValueJson: { model: 'flux-pro-1.1', steps: 28, guidance: 3.5 },
    isSecret: false,
    environment: 'all',
  },
  {
    providerSlug: 'fal_ai',
    settingKey: 'default_model',
    settingValueJson: {
      model: 'fal-ai/kling-video/v2/master/text-to-video',
      resolutions: ['360p', '720p', '1080p', '4k'],
      durationsSec: [6, 15, 30],
    },
    isSecret: false,
    environment: 'all',
  },
  {
    providerSlug: 'shotstack',
    settingKey: 'render_defaults',
    settingValueJson: { stage: 'v1', format: 'mp4', fps: 30, defaultResolution: '1080' },
    isSecret: false,
    environment: 'all',
  },
  {
    providerSlug: 'heygen',
    settingKey: 'render_defaults',
    settingValueJson: {
      testMode: false,
      captionDefault: true,
      supportedRatios: ['9:16', '16:9', '1:1', '4:5'],
    },
    isSecret: false,
    environment: 'all',
  },
  {
    providerSlug: 'creatify',
    settingKey: 'render_defaults',
    settingValueJson: { modelVersion: 'standard', supportedRatios: ['9:16', '16:9', '1:1', '4:5'] },
    isSecret: false,
    environment: 'all',
  },
  {
    providerSlug: 'gemini',
    settingKey: 'default_model',
    settingValueJson: { model: 'gemini-2.5-flash', temperature: 0.7 },
    isSecret: false,
    environment: 'all',
  },
];

export const FEATURE_FLAGS_SEED: FeatureFlagSeedItem[] = [
  {
    flagKey: 'studio.ugc_generation',
    name: 'AI UGC Studio',
    description: 'Enables AI UGC avatar video generation via HeyGen and Creatify.',
    isEnabled: true,
    rolloutPct: 100,
    rulesJson: null,
  },
  {
    flagKey: 'studio.image_generation',
    name: 'AI Image Ads Studio',
    description: 'Enables multi-provider AI image generation and SVG canvas editor.',
    isEnabled: true,
    rolloutPct: 100,
    rulesJson: null,
  },
  {
    flagKey: 'studio.video_generation',
    name: 'AI Video Ads Studio',
    description: 'Enables Fal.ai AI video ad draft generation.',
    isEnabled: true,
    rolloutPct: 100,
    rulesJson: null,
  },
  {
    flagKey: 'studio.shotstack_variants',
    name: 'Shotstack Video-to-Ad Variants',
    description: 'Enables multi-variant Shotstack timeline rendering from templates.',
    isEnabled: true,
    rolloutPct: 100,
    rulesJson: null,
  },
  {
    flagKey: 'studio.seo_writer',
    name: 'SEO Blog Post Generator',
    description: 'Enables AI-assisted long-form SEO blog post creation.',
    isEnabled: true,
    rolloutPct: 100,
    rulesJson: null,
  },
  {
    flagKey: 'billing.pay_as_you_go',
    name: 'Pay-As-You-Go Overage Billing',
    description: 'Allows organizations to enable metered Stripe overage beyond plan credits.',
    isEnabled: true,
    rolloutPct: 100,
    rulesJson: null,
  },
  {
    flagKey: 'providers.auto_fallback',
    name: 'Automatic Provider Fallback',
    description: 'Automatically retries failed generation jobs with secondary enabled provider.',
    isEnabled: true,
    rolloutPct: 100,
    rulesJson: null,
  },
  {
    flagKey: 'commerce.shopify_sync',
    name: 'Shopify Product Catalog Sync',
    description: 'Enables syncing product catalogs from connected Shopify storefronts.',
    isEnabled: true,
    rolloutPct: 100,
    rulesJson: null,
  },
];

export const PRICING_PLANS_SEED: PricingPlanSeedItem[] = [
  {
    slug: 'starter',
    name: 'Starter',
    subtitle: 'For solo founders launching first paid creatives.',
    monthlyPriceCents: 3900,
    annualPriceCents: 3100,
    monthlyCredits: 150,
    creditsBadge: '150 credits',
    featuresJson: [
      '150 monthly AI credits',
      '2 Brand Kits & Shopify sync',
      '500+ AI UGC avatars',
      '1080p MP4 & PNG exports',
    ],
    isHighlighted: false,
    isActive: true,
    stripeMonthlyPriceId: null,
    stripeAnnualPriceId: null,
    sortOrder: 1,
  },
  {
    slug: 'growth',
    name: 'Growth',
    subtitle: 'For DTC brands scaling Meta, TikTok & YouTube.',
    monthlyPriceCents: 8900,
    annualPriceCents: 7100,
    monthlyCredits: 500,
    creditsBadge: 'Current Plan',
    featuresJson: [
      '500 monthly AI credits',
      'Unlimited Brand Kits & custom avatars',
      'All 1,500+ AI actors & voice cloning',
      'Competitor Spy + direct ad account publishing',
    ],
    isHighlighted: true,
    isActive: true,
    stripeMonthlyPriceId: null,
    stripeAnnualPriceId: null,
    sortOrder: 2,
  },
  {
    slug: 'agency',
    name: 'Agency',
    subtitle: 'For performance teams managing multiple stores.',
    monthlyPriceCents: 24900,
    annualPriceCents: 19900,
    monthlyCredits: 2000,
    creditsBadge: '2,000 credits',
    featuresJson: [
      '2,000 monthly AI credits',
      '10 team seats & client workspaces',
      '4K Veo video renders & priority queue',
      'Dedicated creative strategist & API access',
    ],
    isHighlighted: false,
    isActive: true,
    stripeMonthlyPriceId: null,
    stripeAnnualPriceId: null,
    sortOrder: 3,
  },
];

export const ADMIN_SETTINGS_SEED: AdminSettingSeedItem[] = [
  {
    settingKey: 'billing.credit_topup_packs',
    category: 'billing',
    valueJson: [
      { id: 'pack-250', credits: 250, priceCents: 2900, label: '+250 Credits ($29)' },
      { id: 'pack-500', credits: 500, priceCents: 1900, label: '+500 Top-up Credits ($19)' },
    ],
    description: 'One-time credit top-up packs purchasable via Stripe Checkout.',
    isPublic: true,
  },
  {
    settingKey: 'billing.credit_cost_matrix',
    category: 'billing',
    valueJson: {
      image: { default: 2, batch4: 6, remix: 2 },
      video: { '6s': 8, '15s': 12, '30s': 20, resolution4kMultiplier: 1.5 },
      ugc: { default: 10 },
      render: { perVariant: 4 },
      seo_blog: { default: 3 },
      paygCreditCents: 12,
    },
    description: 'Credit cost per generation action and PAYG overage unit rate.',
    isPublic: true,
  },
  {
    settingKey: 'limits.generation_max_concurrent_per_org',
    category: 'limits',
    valueJson: { starter: 2, growth: 5, agency: 15 },
    description: 'Maximum concurrent active AI generation jobs per organization tier.',
    isPublic: false,
  },
];

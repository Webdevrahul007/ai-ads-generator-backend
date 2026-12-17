export type AdsUploadStep = 1 | 2 | 3;

export type CampaignObjective =
  | 'Leads & Calls'
  | 'Website Traffic'
  | 'Sales Conversions';

export type BidStrategy = 'Highest Volume' | 'Cost Per Result Goal';

export type AdCallToAction = 'LEARN MORE' | 'CALL NOW' | 'BOOK NOW';

export type AdMediaKind = 'image' | 'video';

export interface AdsUploadDraft {
  // Step 1: Campaign Setup
  campaignName: string;
  campaignObjective: CampaignObjective;
  dailyBudget: string;
  bidStrategy: BidStrategy;

  // Step 2: Ad Set & Targeting
  adSetName: string;
  destinationUrl: string;
  startDate: string;
  endDate: string;
  targetedLocations: string;

  // Step 3: Ad Creative
  adName: string;
  primaryText: string;
  page: string;
  callToAction: AdCallToAction;
  utmParameters: string;

  // Media preview
  mediaUrl: string;
  mediaKind: AdMediaKind;
  mediaFileName: string | null;
}

export interface AdsUploadValidationErrors {
  campaignName?: string;
  campaignObjective?: string;
  adSetName?: string;
  destinationUrl?: string;
  adName?: string;
  primaryText?: string;
  page?: string;
}

export interface PublishedAdCampaign {
  id: string;
  campaignName: string;
  campaignObjective: CampaignObjective;
  dailyBudget: string;
  adSetName: string;
  adName: string;
  page: string;
  callToAction: AdCallToAction;
  destinationUrl: string;
  finalUrl: string;
  accountLabel: string;
  publishedAt: string;
}

export interface AdsUploadPageOption {
  name: string;
  avatarUrl: string;
  defaultDomain: string;
}

export const CAMPAIGN_OBJECTIVES: readonly CampaignObjective[] = [
  'Leads & Calls',
  'Website Traffic',
  'Sales Conversions',
];

export const BID_STRATEGIES: readonly BidStrategy[] = [
  'Highest Volume',
  'Cost Per Result Goal',
];

export const AD_CTA_OPTIONS: readonly AdCallToAction[] = [
  'LEARN MORE',
  'CALL NOW',
  'BOOK NOW',
];

export const ADS_UPLOAD_STEPS: readonly {
  step: AdsUploadStep;
  label: string;
}[] = [
  { step: 1, label: 'Campaign Setup' },
  { step: 2, label: 'Ad Set & Targeting' },
  { step: 3, label: 'Ad Creative' },
];

export const DEFAULT_ADS_UPLOAD_AVATAR = '/src/assets/images/ads_upload_avatar.png';
export const DEFAULT_ADS_UPLOAD_CREATIVE = '/src/assets/images/ads_upload_creative.png';

export const DEFAULT_ADS_UPLOAD_PAGES: readonly AdsUploadPageOption[] = [
  {
    name: 'Ai Healthcare Marketing',
    avatarUrl: DEFAULT_ADS_UPLOAD_AVATAR,
    defaultDomain: 'https://aihealthcaremarketing.com',
  },
  {
    name: 'Share the count',
    avatarUrl: '/src/assets/images/avatar_priya_1796835671984.jpg',
    defaultDomain: 'https://sharethecount.com',
  },
  {
    name: 'Velo Nord',
    avatarUrl: '/src/assets/images/ad_commuter_ebike_1796835724688.jpg',
    defaultDomain: 'https://velonord.com',
  },
];

export interface AdsUploadSeed {
  adName: string;
  brand: string;
  primaryText: string;
  mediaUrl: string;
  destinationUrl?: string;
  accountLabel?: string;
  returnTo: string;
}

export function createInitialAdsUploadDraft(): AdsUploadDraft {
  return {
    campaignName: 'Ai Healthcare Marketing — Q4 Leads',
    campaignObjective: 'Leads & Calls',
    dailyBudget: '$50.00 / day',
    bidStrategy: 'Highest Volume',

    adSetName: 'Ai Healthcare Marketing Audience',
    destinationUrl: 'https://aihealthcaremarketing.com',
    startDate: '12/14/2026, 10:20 AM',
    endDate: '',
    targetedLocations: 'United States, Canada · Ages 25–64',

    adName: 'Ai Healthcare Marketing Ad',
    primaryText:
      "We specialize in getting customers to your business whether it's to your website or your brick & mortar, we help them find you. [CALL NOW] 800.639.1622",
    page: 'Ai Healthcare Marketing',
    callToAction: 'LEARN MORE',
    utmParameters: 'utm_source=adcrex&utm_medium=ai_ad',

    mediaUrl: DEFAULT_ADS_UPLOAD_CREATIVE,
    mediaKind: 'image',
    mediaFileName: null,
  };
}

/**
 * Builds an AdsUploadDraft prefilled from a Social Preview creative handoff.
 */
export function createDraftFromSocialPreview(seed: AdsUploadSeed): AdsUploadDraft {
  const base = createInitialAdsUploadDraft();
  const brand = seed.brand.trim() || base.page;
  const slug = brand.toLowerCase().replace(/[^a-z0-9]/g, '') || 'adcrex';
  const matchedPage = DEFAULT_ADS_UPLOAD_PAGES.find(
    (option) => option.name.toLowerCase() === brand.toLowerCase(),
  );

  return {
    ...base,
    campaignName: `${brand} — Paid Social Launch`,
    adSetName: `${brand} Audience`,
    destinationUrl:
      seed.destinationUrl?.trim() ||
      matchedPage?.defaultDomain ||
      `https://${slug}.com`,
    adName: seed.adName.trim() || `${brand} Ad`,
    primaryText: seed.primaryText.trim() || base.primaryText,
    page: matchedPage?.name ?? brand,
    mediaUrl: seed.mediaUrl || base.mediaUrl,
    mediaKind: 'image',
    mediaFileName: null,
  };
}

/**
 * Ensures the active page name is always included in the Page dropdown options.
 */
export function buildAdsUploadPageOptions(
  activePage: string,
  fallbackAvatarUrl: string = DEFAULT_ADS_UPLOAD_AVATAR,
): AdsUploadPageOption[] {
  const trimmed = activePage.trim();
  if (
    !trimmed ||
    DEFAULT_ADS_UPLOAD_PAGES.some(
      (option) => option.name.toLowerCase() === trimmed.toLowerCase(),
    )
  ) {
    return [...DEFAULT_ADS_UPLOAD_PAGES];
  }

  const slug = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '') || 'adcrex';
  return [
    {
      name: trimmed,
      avatarUrl: fallbackAvatarUrl,
      defaultDomain: `https://${slug}.com`,
    },
    ...DEFAULT_ADS_UPLOAD_PAGES,
  ];
}

/**
 * Extracts a clean uppercase hostname for the social feed link strip preview.
 */
export function extractPreviewDomain(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'AIHEALTHCAREMARKETING.COM';

  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    return parsed.hostname.replace(/^www\./i, '').toUpperCase() || 'AIHEALTHCAREMARKETING.COM';
  } catch {
    const cleaned = trimmed
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./i, '')
      .split(/[/?#]/)[0];
    return (cleaned || 'AIHEALTHCAREMARKETING.COM').toUpperCase();
  }
}

/**
 * Builds the resolved destination URL with UTM parameters attached cleanly.
 */
export function buildTrackedDestinationUrl(destinationUrl: string, utmParameters: string): string {
  const trimmedUrl = destinationUrl.trim();
  if (!trimmedUrl) return '';

  const normalizedUrl = /^https?:\/\//i.test(trimmedUrl) ? trimmedUrl : `https://${trimmedUrl}`;
  const trimmedUtm = utmParameters.trim().replace(/^[?&]+/, '');
  if (!trimmedUtm) return normalizedUrl;

  const separator = normalizedUrl.includes('?') ? '&' : '?';
  return `${normalizedUrl}${separator}${trimmedUtm}`;
}

/**
 * Validates required fields for a specific Ads Upload step.
 */
export function validateAdsUploadStep(
  step: AdsUploadStep,
  draft: AdsUploadDraft,
): AdsUploadValidationErrors {
  const errors: AdsUploadValidationErrors = {};

  if (step === 1) {
    if (!draft.campaignName.trim()) {
      errors.campaignName = 'Enter a campaign name.';
    }
    if (!draft.campaignObjective.trim()) {
      errors.campaignObjective = 'Select a campaign objective.';
    }
  } else if (step === 2) {
    if (!draft.adSetName.trim()) {
      errors.adSetName = 'Enter an ad set name.';
    }
    const url = draft.destinationUrl.trim();
    if (!url) {
      errors.destinationUrl = 'Enter a destination URL.';
    } else {
      try {
        const parsed = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
        if (!parsed.hostname.includes('.')) {
          errors.destinationUrl = 'Enter a valid website domain.';
        }
      } catch {
        errors.destinationUrl = 'Enter a valid destination URL.';
      }
    }
  } else if (step === 3) {
    if (!draft.adName.trim()) {
      errors.adName = 'Enter an ad name.';
    }
    if (!draft.primaryText.trim()) {
      errors.primaryText = 'Enter primary ad text.';
    }
    if (!draft.page.trim()) {
      errors.page = 'Select a page for this ad.';
    }
  }

  return errors;
}

/**
 * Validates all 3 steps before publishing and returns the first step containing errors.
 */
export function validateFullAdsUploadDraft(draft: AdsUploadDraft): {
  valid: boolean;
  errors: AdsUploadValidationErrors;
  firstInvalidStep: AdsUploadStep | null;
} {
  const step1 = validateAdsUploadStep(1, draft);
  const step2 = validateAdsUploadStep(2, draft);
  const step3 = validateAdsUploadStep(3, draft);
  const errors: AdsUploadValidationErrors = { ...step1, ...step2, ...step3 };

  let firstInvalidStep: AdsUploadStep | null = null;
  if (Object.keys(step1).length > 0) firstInvalidStep = 1;
  else if (Object.keys(step2).length > 0) firstInvalidStep = 2;
  else if (Object.keys(step3).length > 0) firstInvalidStep = 3;

  return {
    valid: firstInvalidStep === null,
    errors,
    firstInvalidStep,
  };
}

/**
 * Creates a persisted campaign launch record from a validated draft.
 */
export function createPublishedCampaignRecord(
  draft: AdsUploadDraft,
  accountLabel = 'Meta Ads · #48219',
  now: Date = new Date(),
): PublishedAdCampaign {
  return {
    id: `ad-pub-${now.getTime()}`,
    campaignName: draft.campaignName.trim(),
    campaignObjective: draft.campaignObjective,
    dailyBudget: draft.dailyBudget.trim() || '$50.00 / day',
    adSetName: draft.adSetName.trim(),
    adName: draft.adName.trim(),
    page: draft.page.trim(),
    callToAction: draft.callToAction,
    destinationUrl: draft.destinationUrl.trim(),
    finalUrl: buildTrackedDestinationUrl(draft.destinationUrl, draft.utmParameters),
    accountLabel,
    publishedAt: now.toISOString(),
  };
}

/**
 * Resolves the avatar URL for the currently selected page in the Smart Preview card.
 */
export function resolvePageAvatar(
  pageName: string,
  pages: readonly AdsUploadPageOption[] = DEFAULT_ADS_UPLOAD_PAGES,
): string {
  const match = pages.find((option) => option.name === pageName);
  return match?.avatarUrl ?? DEFAULT_ADS_UPLOAD_AVATAR;
}

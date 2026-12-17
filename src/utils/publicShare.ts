import { MEDIA_URLS } from '../assets/mediaUrls';
import type {
  ImageDeckAdItem,
  LibraryItem,
  PublicShareRecord,
  SocialPreviewItem,
  UgcDeckAdItem,
  UgcSocialPreviewItem,
  VideoDeckAdItem,
} from '../types';

export const DEFAULT_PUBLIC_SHARE_ID = 'velo-nord-spring-26';

export const SEEDED_PUBLIC_SHARES: Record<string, PublicShareRecord> = {
  [DEFAULT_PUBLIC_SHARE_ID]: {
    id: DEFAULT_PUBLIC_SHARE_ID,
    sourceId: 'ugc-deck-1',
    adType: 'ugc',
    brand: 'Velo Nord',
    sharedBy: 'Velo Nord Marketing',
    campaignTitle: 'Velo Nord — Spring Launch Ads',
    creativeTitle: 'Velo Nord — Spring Launch Ad',
    description:
      'Review the generated creatives, ad copy, and placement details below. Anyone with this link can view and download without signing in.',
    image: MEDIA_URLS.IMG_14,
    ratio: '9:16',
    duration: '15s',
    headline: 'Skip the traffic on a 24-lb commuter e-bike',
    primaryText:
      'Folds in 3 seconds, rides 50 miles on a single charge, and fits right under your desk. Try Velo Nord risk-free for 14 days.',
    callToAction: 'Shop Spring Collection',
    placements: 'Meta Reels, TikTok Ads, and YouTube Shorts',
    updatedAt: 'Dec 14, 2026',
  },
};

export function slugifyShareSegment(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'ad';
}

function stableShortHash(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).slice(0, 4).padStart(4, '0');
}

export function buildShareSlugId(input: {
  brand: string;
  title: string;
  sourceId?: string;
}): string {
  const brandSlug = slugifyShareSegment(input.brand).slice(0, 18);
  const titleSlug = slugifyShareSegment(input.title).slice(0, 24);
  const hashSeed = `${input.sourceId ?? ''}:${input.brand}:${input.title}`;
  return `${brandSlug}-${titleSlug}-${stableShortHash(hashSeed)}`;
}

export function buildPublicShareUrl(origin: string, shareId: string): string {
  const normalizedOrigin = origin.replace(/\/+$/, '');
  return `${normalizedOrigin}/share/${encodeURIComponent(shareId)}`;
}

export function formatShareUpdatedDate(date: Date = new Date()): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getDefaultPlacements(
  adType: 'image' | 'video' | 'ugc',
  platform?: 'facebook' | 'google' | 'tiktok' | 'instagram' | 'youtube',
): string {
  if (adType === 'ugc') {
    return 'Meta Reels, TikTok Ads, and YouTube Shorts';
  }
  if (platform === 'google') {
    return 'Google Search, YouTube In-Stream, and Demand Gen';
  }
  if (adType === 'video') {
    return 'Meta Reels, Instagram Stories, and YouTube Shorts';
  }
  return 'Facebook Feed, Instagram Feed, and Google Display';
}

export function getDefaultCallToAction(brand: string): string {
  const lower = brand.toLowerCase();
  if (lower.includes('velo')) return 'Shop Spring Collection';
  if (lower.includes('dewy')) return 'Shop Morning Glow';
  if (lower.includes('crumb')) return 'Order Starter Pack';
  if (lower.includes('fizz')) return 'Claim Variety Box';
  return `Shop ${brand}`;
}

export function createPublicShareFromSocialPreview(input: {
  item: SocialPreviewItem;
  primaryCopy: string;
  bannerHeadline: string;
  platform?: 'facebook' | 'google';
  updatedAt?: string;
}): PublicShareRecord {
  const id = buildShareSlugId({
    brand: input.item.brand,
    title: input.item.title,
    sourceId: `${input.item.adType}:${input.item.id}`,
  });

  return {
    id,
    sourceId: input.item.id,
    adType: input.item.adType,
    brand: input.item.brand,
    sharedBy: `${input.item.brand} Marketing`,
    campaignTitle: `${input.item.brand} — ${input.item.title}`,
    creativeTitle: `${input.item.brand} — ${input.item.title}`,
    description:
      'Review the generated creatives, ad copy, and placement details below. Anyone with this link can view and download without signing in.',
    image: input.item.image,
    customSvgPreview: input.item.customSvgPreview,
    ratio: input.item.ratio,
    duration: input.item.duration,
    headline: input.bannerHeadline.trim() || input.item.title,
    primaryText: input.primaryCopy.trim() || input.item.bannerHeadline,
    callToAction: getDefaultCallToAction(input.item.brand),
    placements: getDefaultPlacements(input.item.adType, input.platform),
    updatedAt: input.updatedAt ?? formatShareUpdatedDate(),
  };
}

export function createPublicShareFromUgcPreview(input: {
  item: UgcSocialPreviewItem;
  selectedPlatforms?: string[];
  updatedAt?: string;
}): PublicShareRecord {
  const id = buildShareSlugId({
    brand: input.item.brand,
    title: input.item.title,
    sourceId: `ugc:${input.item.id}`,
  });

  const cleanHook = input.item.hookQuote.replace(/[“”"]/g, '').trim();
  const placements =
    input.selectedPlatforms && input.selectedPlatforms.length > 0
      ? input.selectedPlatforms.join(', ')
      : getDefaultPlacements('ugc');

  return {
    id,
    sourceId: input.item.id,
    adType: 'ugc',
    brand: input.item.brand,
    sharedBy: `${input.item.brand} Marketing`,
    campaignTitle: `${input.item.brand} — ${input.item.title}`,
    creativeTitle: `${input.item.brand} — ${input.item.title}`,
    description:
      'Review the generated creatives, ad copy, and placement details below. Anyone with this link can view and download without signing in.',
    image: input.item.image,
    ratio: input.item.ratio || '9:16',
    duration: input.item.duration || '15s',
    headline: cleanHook || input.item.title,
    primaryText: input.item.prompt.trim() || cleanHook,
    callToAction: getDefaultCallToAction(input.item.brand),
    placements,
    updatedAt: input.updatedAt ?? formatShareUpdatedDate(),
  };
}

export function formatAdCopyClipboardText(input: {
  headline: string;
  primaryText: string;
  callToAction: string;
}): string {
  return `${input.headline.trim()}\n\n${input.primaryText.trim()}\n\nCTA: ${input.callToAction.trim()}`;
}

export function formatStageRatioText(ratio: string, duration?: string): string {
  const normalizedRatio = ratio || '9:16';
  const orientation =
    normalizedRatio === '9:16'
      ? 'Vertical'
      : normalizedRatio === '16:9'
        ? 'Widescreen'
        : normalizedRatio === '4:5'
          ? 'Portrait'
          : normalizedRatio === '1:1'
            ? 'Square'
            : 'Creative';
  return duration ? `${normalizedRatio} ${orientation} · ${duration}` : `${normalizedRatio} ${orientation}`;
}

export function getShareStageAspectClass(ratio: string): string {
  if (ratio === '16:9') return 'aspect-video max-w-[540px]';
  if (ratio === '1:1') return 'aspect-square max-w-[400px]';
  if (ratio === '9:16') return 'aspect-[9/16] max-w-[300px]';
  return 'aspect-[4/5] max-w-[380px]';
}

export function resolvePublicShareById(
  id: string,
  savedShares: Record<string, PublicShareRecord>,
  fallbackSources?: {
    libraryItems?: readonly LibraryItem[];
    imageDeck?: readonly ImageDeckAdItem[];
    videoDeck?: readonly VideoDeckAdItem[];
    ugcDeck?: readonly UgcDeckAdItem[];
  },
): PublicShareRecord | null {
  const normalizedId = id.trim();
  if (!normalizedId) return null;

  if (savedShares[normalizedId]) {
    return savedShares[normalizedId];
  }

  if (SEEDED_PUBLIC_SHARES[normalizedId]) {
    return SEEDED_PUBLIC_SHARES[normalizedId];
  }

  // Match by sourceId in any saved share record
  const bySource = Object.values(savedShares).find(
    (entry) => entry.sourceId === normalizedId,
  );
  if (bySource) return bySource;

  if (fallbackSources) {
    const imgMatch = fallbackSources.imageDeck?.find((item) => item.id === normalizedId);
    if (imgMatch) {
      return createPublicShareFromSocialPreview({
        item: {
          id: imgMatch.id,
          adType: 'image',
          title: imgMatch.title,
          brand: imgMatch.brand,
          image: imgMatch.image,
          ratio: imgMatch.ratio,
          primaryCopy: imgMatch.prompt,
          bannerHeadline: imgMatch.title,
          returnTo: '/ai-image-ads',
        },
        primaryCopy: imgMatch.prompt,
        bannerHeadline: imgMatch.title,
        updatedAt: 'Dec 14, 2026',
      });
    }

    const vidMatch = fallbackSources.videoDeck?.find((item) => item.id === normalizedId);
    if (vidMatch) {
      return createPublicShareFromSocialPreview({
        item: {
          id: vidMatch.id,
          adType: 'video',
          title: vidMatch.title,
          brand: vidMatch.brand,
          image: vidMatch.image,
          ratio: vidMatch.ratio,
          duration: vidMatch.duration,
          primaryCopy: vidMatch.prompt,
          bannerHeadline: vidMatch.title,
          returnTo: '/ai-video-ads',
        },
        primaryCopy: vidMatch.prompt,
        bannerHeadline: vidMatch.title,
        updatedAt: 'Dec 14, 2026',
      });
    }

    const ugcMatch = fallbackSources.ugcDeck?.find((item) => item.id === normalizedId);
    if (ugcMatch) {
      return createPublicShareFromUgcPreview({
        item: {
          id: ugcMatch.id,
          title: ugcMatch.title,
          brand: ugcMatch.brand,
          actorName: ugcMatch.actorName,
          image: ugcMatch.image,
          ratio: ugcMatch.ratio,
          duration: ugcMatch.duration,
          hookQuote: ugcMatch.hookQuote,
          prompt: ugcMatch.prompt,
          voiceStyle: ugcMatch.voiceStyle,
          returnTo: '/ugc-ads',
        },
        updatedAt: 'Dec 14, 2026',
      });
    }

    const libMatch = fallbackSources.libraryItems?.find((item) => item.id === normalizedId);
    if (libMatch) {
      return {
        id: normalizedId,
        sourceId: libMatch.id,
        adType: libMatch.type,
        brand: libMatch.brand,
        sharedBy: `${libMatch.brand} Marketing`,
        campaignTitle: `${libMatch.brand} — ${libMatch.title}`,
        creativeTitle: `${libMatch.brand} — ${libMatch.title}`,
        description:
          'Review the generated creatives, ad copy, and placement details below. Anyone with this link can view and download without signing in.',
        image: libMatch.image,
        ratio: libMatch.ratio,
        duration: libMatch.duration,
        headline: libMatch.title,
        primaryText:
          libMatch.promptOrScript ??
          `Explore the latest ${libMatch.brand} campaign creative built for ${libMatch.channel ?? 'paid social'}.`,
        callToAction: getDefaultCallToAction(libMatch.brand),
        placements: libMatch.channel || getDefaultPlacements(libMatch.type),
        updatedAt: 'Dec 14, 2026',
      };
    }
  }

  return null;
}

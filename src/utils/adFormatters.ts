import type {
  GenerationSource,
  UgcPreviewPlatform,
  UgcPublishStatus,
} from '../types';

export const MAX_UGC_SCRIPT_LENGTH = 200;

export const SAMPLE_UGC_HOOK =
  'Stop scrolling if you spend $6 every morning on iced oat lattes. Here is how I pour the same creamy café cup at home for 95 cents.';

export const DEFAULT_UGC_SCRIPT =
  'I ditched my morning subway transfer for a 24-pound e-bike that folds in three seconds. Forty-eight miles on one charge—and zero sweat.';

export const IMAGE_PROMPT_ENHANCEMENT =
  'High-contrast focal product, clean safe-zone margin for Meta & IG headline overlay, natural daylight.';

export const VIDEO_PROMPT_ENHANCEMENT =
  'Strong 2-second visual hook, kinetic editorial subtitles in safe zone, crisp product close-up before endcard CTA.';

export function clampUgcScript(script: string): string {
  return script.slice(0, MAX_UGC_SCRIPT_LENGTH);
}

export function formatScriptCounter(script: string): string {
  const length = Math.min(script.length, MAX_UGC_SCRIPT_LENGTH);
  return `${length}/${MAX_UGC_SCRIPT_LENGTH} char`;
}

export function enhanceImagePrompt(prompt: string): string {
  const trimmed = prompt.trim();
  if (!trimmed) return IMAGE_PROMPT_ENHANCEMENT;
  if (trimmed.includes(IMAGE_PROMPT_ENHANCEMENT)) return trimmed;
  return `${trimmed} ${IMAGE_PROMPT_ENHANCEMENT}`;
}

export function enhanceVideoPrompt(prompt: string): string {
  const trimmed = prompt.trim();
  if (!trimmed) return VIDEO_PROMPT_ENHANCEMENT;
  if (trimmed.includes(VIDEO_PROMPT_ENHANCEMENT)) return trimmed;
  return `${trimmed} ${VIDEO_PROMPT_ENHANCEMENT}`;
}

export function cycleBrandKit(
  brands: readonly string[],
  currentIndex: number,
): { nextIndex: number; brand: string } {
  if (brands.length === 0) {
    return { nextIndex: 0, brand: 'Default' };
  }
  const safeCurrent = ((currentIndex % brands.length) + brands.length) % brands.length;
  const nextIndex = (safeCurrent + 1) % brands.length;
  return { nextIndex, brand: brands[nextIndex] };
}

export function formatImageBatchMeta(count: number, ratio: string, brand: string): string {
  return `${count} variations · ${ratio} · ${brand}`;
}

export function formatVideoBatchMeta(
  count: number,
  ratio: string,
  duration: string,
  brand: string,
): string {
  return `${count} drafts · ${ratio} · ${duration} · ${brand}`;
}

export function getMediaAspectClass(ratio: string): string {
  switch (ratio) {
    case '4:5':
      return 'aspect-[4/5]';
    case '9:16':
      return 'aspect-[9/16]';
    case '2:3':
      return 'aspect-[2/3]';
    case '16:9':
      return 'aspect-video';
    case '4:3':
      return 'aspect-[4/3]';
    case '1:1':
    default:
      return 'aspect-square';
  }
}

export function getImageAspectClass(ratio: string): string {
  return getMediaAspectClass(ratio);
}

export function getVideoModalMaxWidthClass(ratio: string): string {
  switch (ratio) {
    case '16:9':
      return 'max-w-2xl';
    case '9:16':
    case '2:3':
      return 'max-w-sm';
    case '1:1':
    case '4:5':
    default:
      return 'max-w-md';
  }
}

export function getSocialPreviewCardMaxWidthClass(ratio: string): string {
  switch (ratio) {
    case '16:9':
      return 'max-w-[540px]';
    case '9:16':
      return 'max-w-[360px]';
    case '2:3':
      return 'max-w-[400px]';
    case '1:1':
    case '4:5':
    default:
      return 'max-w-[460px]';
  }
}

export function extractDomainFromUrl(rawUrl: string): string {
  const cleaned = rawUrl.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0];
  return cleaned || 'brand.com';
}

export function getGenerationReturnRoute(
  source: GenerationSource,
): '/ai-image-ads' | '/ai-video-ads' | '/ugc-ads' {
  switch (source) {
    case 'image':
      return '/ai-image-ads';
    case 'ugc':
      return '/ugc-ads';
    case 'video':
    default:
      return '/ai-video-ads';
  }
}

export function getGenerationWorkspaceLabel(source: GenerationSource): string {
  switch (source) {
    case 'image':
      return 'AI Image Ads';
    case 'ugc':
      return 'UGC Ads';
    case 'video':
    default:
      return 'AI Video Ads';
  }
}

export function getGenerationAdTypeLabel(source: GenerationSource): string {
  switch (source) {
    case 'image':
      return 'image';
    case 'ugc':
      return 'UGC';
    case 'video':
    default:
      return 'video';
  }
}

export function formatGenerationQueueMeta(
  readyCount: number,
  totalCount: number,
  ratio: string,
  duration?: string,
): string {
  return duration
    ? `${readyCount} of ${totalCount} ready · ${ratio} · ${duration}`
    : `${readyCount} of ${totalCount} ready · ${ratio}`;
}

export function formatBrandDomain(brand: string): string {
  const slug = brand.toLowerCase().replace(/[^a-z0-9]/g, '');
  return slug ? `${slug}.com` : 'adcrex.com';
}

export function getBrandMonogram(brand: string): string {
  const match = brand.trim().match(/[a-zA-Z0-9]/);
  return match ? match[0].toUpperCase() : 'A';
}

export function getSocialPublishCopy(platform: 'facebook' | 'google'): {
  title: string;
  subtitle: string;
} {
  return platform === 'facebook'
    ? { title: 'Upload to Meta Ads', subtitle: 'Publish to Facebook & Instagram' }
    : { title: 'Upload to Google Ads', subtitle: 'Publish to Google Search & Display' };
}

export function formatVideoDeckBadge(count: number): string {
  const safeCount = Math.max(0, Math.floor(count));
  const noun = safeCount === 1 ? 'Generated Ad' : 'Generated Ads';
  return `AI Video Deck · ${safeCount} ${noun}`;
}

export function formatImageDeckBadge(count: number): string {
  const safeCount = Math.max(0, Math.floor(count));
  const noun = safeCount === 1 ? 'Generated Ad' : 'Generated Ads';
  return `AI Image Deck · ${safeCount} ${noun}`;
}

export function formatUgcDeckBadge(count: number): string {
  const safeCount = Math.max(0, Math.floor(count));
  const noun = safeCount === 1 ? 'Creator Variation' : 'Creator Variations';
  return `UGC Ads Deck · ${safeCount} ${noun}`;
}

export function toLongVideoDuration(duration: string): string {
  switch (duration) {
    case '6s':
    case '6 Seconds':
      return '6 Seconds';
    case '30s':
    case '30 Seconds':
      return '30 Seconds';
    case '15s':
    case '15 Seconds':
    default:
      return '15 Seconds';
  }
}

export function toShortVideoDuration(duration: string): string {
  switch (duration) {
    case '6s':
    case '6 Seconds':
      return '6s';
    case '30s':
    case '30 Seconds':
      return '30s';
    case '15s':
    case '15 Seconds':
    default:
      return '15s';
  }
}

export function getUgcPlatformPillLabel(platform: UgcPreviewPlatform): string {
  switch (platform) {
    case 'instagram':
      return 'Instagram · Reels';
    case 'youtube':
      return 'YouTube · Shorts';
    case 'tiktok':
    default:
      return 'TikTok · For You';
  }
}

export function formatBrandSocialHandle(brand: string): string {
  const slug = brand.toLowerCase().replace(/[^a-z0-9]/g, '');
  return slug || 'adcrex';
}

export function getUgcPlacementBadgeLabel(ratio: string): string {
  switch (ratio) {
    case '9:16':
      return '9:16 Vertical Placement';
    case '4:5':
      return '4:5 Portrait Placement';
    case '1:1':
      return '1:1 Square Placement';
    case '16:9':
      return '16:9 Landscape Placement';
    default:
      return `${ratio} Placement`;
  }
}

export function getUgcPreviewFrameMaxWidthClass(ratio: string): string {
  switch (ratio) {
    case '16:9':
      return 'max-w-[640px]';
    case '1:1':
      return 'max-w-[440px]';
    case '4:5':
      return 'max-w-[390px]';
    case '9:16':
    default:
      return 'max-w-[360px]';
  }
}

export function formatUgcPublishCtaTitle(
  selectedCount: number,
  status: UgcPublishStatus,
): string {
  if (status === 'posting') return 'Posting...';
  if (selectedCount <= 0) return 'Select an Account to Post';
  const noun = selectedCount === 1 ? 'Account' : 'Accounts';
  if (status === 'posted') return `Posted to ${selectedCount} ${noun} ✓`;
  return `Post to ${selectedCount} Selected ${noun}`;
}

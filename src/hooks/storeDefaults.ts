import { INITIAL_UGC_DECK_ITEMS } from '../assets/catalog';
import { MEDIA_URLS } from '../assets/mediaUrls';
import type { ImageEditorSeed } from '../lib/svgCanvasEditor';
import type {
  GenerationJob,
  SocialPreviewItem,
  UgcSocialPreviewItem,
} from '../types';

export const DEFAULT_GENERATION_JOB: GenerationJob = {
  source: 'video',
  brand: 'Velo Nord',
  ratio: '9:16',
  duration: '15s',
  modelOrVoice: 'Veo model',
  modeLabel: '15s vertical TikTok & Reels cut',
  prompt: '24-lb folding e-bike glides past morning traffic in 3 seconds flat.',
  previewImage: MEDIA_URLS.IMG_14,
  variations: [
    'Hook: Morning commute',
    '1-hand fold demo',
    'Creator POV ride',
    'Offer CTA endcard',
  ],
  startedAt: 0,
};

export const DEFAULT_SOCIAL_PREVIEW_ITEM: SocialPreviewItem = {
  id: 'img-1',
  adType: 'image',
  title: 'Hero lifestyle cut',
  brand: 'Velo Nord',
  image: MEDIA_URLS.IMG_14,
  ratio: '1:1',
  primaryCopy:
    'Glide past morning gridlock on our 24-lb commuter e-bike. 48-mile range, 1-hand train fold, and zero sweat—built for real city streets.',
  bannerHeadline: '48-Mile Range. 24-lb Frame.',
  returnTo: '/ai-image-ads',
};

export const DEFAULT_IMAGE_EDITOR_TARGET: ImageEditorSeed = {
  id: DEFAULT_SOCIAL_PREVIEW_ITEM.id,
  title: DEFAULT_SOCIAL_PREVIEW_ITEM.title,
  brand: DEFAULT_SOCIAL_PREVIEW_ITEM.brand,
  image: DEFAULT_SOCIAL_PREVIEW_ITEM.image,
  ratio: DEFAULT_SOCIAL_PREVIEW_ITEM.ratio,
  headline: DEFAULT_SOCIAL_PREVIEW_ITEM.bannerHeadline,
  primaryCopy: DEFAULT_SOCIAL_PREVIEW_ITEM.primaryCopy,
  returnTo: '/social-preview',
};

export const DEFAULT_UGC_SOCIAL_PREVIEW_ITEM: UgcSocialPreviewItem = {
  id: INITIAL_UGC_DECK_ITEMS[0]?.id ?? 'ugc-deck-1',
  title: INITIAL_UGC_DECK_ITEMS[0]?.title ?? 'Hanna · Unboxing Hook',
  brand: INITIAL_UGC_DECK_ITEMS[0]?.brand ?? 'Velo Nord',
  actorName: INITIAL_UGC_DECK_ITEMS[0]?.actorName ?? 'Hanna',
  image: INITIAL_UGC_DECK_ITEMS[0]?.image ?? MEDIA_URLS.IMG_14,
  ratio: INITIAL_UGC_DECK_ITEMS[0]?.ratio ?? '9:16',
  duration: INITIAL_UGC_DECK_ITEMS[0]?.duration ?? '15s',
  hookQuote:
    INITIAL_UGC_DECK_ITEMS[0]?.hookQuote ??
    '“Stop scrolling if you commute daily—watch this 24-lb bike fold in 1 second.”',
  prompt:
    INITIAL_UGC_DECK_ITEMS[0]?.prompt ??
    'Hey! Stop scrolling if you still carry a heavy bike—watch this 24-lb Velo Nord fold in 1 second.',
  voiceStyle: INITIAL_UGC_DECK_ITEMS[0]?.voiceStyle ?? 'Natural US',
  returnTo: '/ugc-ads',
};

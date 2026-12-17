import type {
  GenerationJob,
  GenerationSource,
  ImageEditorSeed,
  LibraryItem,
  SocialAccountItem,
  SocialPreviewItem,
  UgcSocialPreviewItem,
  VideoDeckAdItem,
} from '../types';
import { getGenerationReturnRoute } from './adFormatters';

export const PRE_PUBLISH_REVIEW_CHECKS = [
  'Brand logo, colors, and typography verified',
  'Ad copy, visuals, and safe-zone framing checked',
  'Ready to publish across your connected social & ad channels',
] as const;

export type PipelineStepStatus = 'done' | 'active' | 'queued';

export interface GenerationVariationCardState {
  index: number;
  title: string;
  status: 'ready' | 'rendering' | 'queued';
  percent: number;
  etaLabel: string;
}

export interface GenerationProgressSnapshot {
  percent: number;
  isComplete: boolean;
  readyCount: number;
  stepNumber: 1 | 2 | 3 | 4;
  activeStepCopy: string;
  remainingLabel: string;
  stepStatuses: readonly [
    PipelineStepStatus,
    PipelineStepStatus,
    PipelineStepStatus,
    PipelineStepStatus,
  ];
  variationCards: readonly GenerationVariationCardState[];
}

export interface AdReadyDialogViewModel {
  creativeId: string;
  creativeTitle: string;
  exportStatus: string;
  brandKitLabel: string;
  previewImage: string;
  previewAlt: string;
  checklist: readonly string[];
  destinationsText: string;
  connectedCount: number;
  editRoute: '/image-ad-editor' | '/ai-video-ads' | '/ugc-ads';
  publishRoute: '/social-preview' | '/ugc-social-preview';
  libraryItem: LibraryItem;
  socialPreviewItem: SocialPreviewItem;
  ugcSocialPreviewItem: UgcSocialPreviewItem;
  imageEditorSeed: ImageEditorSeed;
  videoDeckItem: VideoDeckAdItem;
}

function getChannelDisplayName(account: SocialAccountItem): string {
  switch (account.iconKey) {
    case 'meta':
      return 'Meta (Feed & Reels)';
    case 'tiktok':
      return 'TikTok Ads';
    case 'youtube':
      return 'YouTube';
    case 'instagram':
      return 'Instagram';
    case 'linkedin':
      return 'LinkedIn Ads';
    case 'pinterest':
      return 'Pinterest Ads';
    default:
      return account.name;
  }
}

export function buildPublishDestinationsSummary(accounts: readonly SocialAccountItem[]): string {
  const connected = accounts.filter((account) => account.connected);
  if (connected.length === 0) {
    return 'No social accounts connected yet. Connect a channel to publish directly.';
  }

  const labels = connected.map(getChannelDisplayName);
  if (labels.length === 1) {
    return `Connected to ${labels[0]}.`;
  }
  if (labels.length === 2) {
    return `Connected to ${labels[0]} and ${labels[1]}.`;
  }
  const head = labels.slice(0, -1).join(', ');
  const tail = labels[labels.length - 1];
  return `Connected to ${head}, and ${tail}.`;
}

export function buildAdReadyCreativeTitle(job: GenerationJob): string {
  const brand = job.brand.trim() || 'Velo Nord';
  const rawTitle = (job.variations[0] ?? '').trim();
  if (!rawTitle) {
    return `${brand} — Spring Launch Ad`;
  }
  const normalizedBrand = brand.toLowerCase();
  const normalizedTitle = rawTitle.toLowerCase();
  if (normalizedTitle.startsWith(normalizedBrand)) {
    return rawTitle;
  }
  return `${brand} — ${rawTitle}`;
}

function extractActorName(job: GenerationJob): string {
  const variation = job.variations[0] ?? '';
  const dotParts = variation.split('·').map((part) => part.trim());
  if (dotParts.length > 1 && dotParts[0]) {
    return dotParts[0];
  }
  const modeParts = job.modeLabel.split('·').map((part) => part.trim());
  if (modeParts.length > 1 && modeParts[1]) {
    return modeParts[1];
  }
  return 'Maya';
}

export function buildAdReadyDialogViewModel(
  job: GenerationJob,
  accounts: readonly SocialAccountItem[],
): AdReadyDialogViewModel {
  const creativeId = `gen-${job.source}-${job.startedAt}`;
  const creativeTitle = buildAdReadyCreativeTitle(job);
  const brand = job.brand.trim() || 'Velo Nord';
  const connectedCount = accounts.filter((account) => account.connected).length;
  const returnTo = getGenerationReturnRoute(job.source);
  const actorName = extractActorName(job);

  const badgeLabel =
    job.source === 'image' ? 'AI Image' : job.source === 'ugc' ? 'UGC Ad' : 'AI Video';
  const channel =
    job.source === 'image'
      ? 'Meta Feed'
      : job.source === 'ugc'
        ? 'TikTok · Reels'
        : 'TikTok · Reels';

  const libraryItem: LibraryItem = {
    id: creativeId,
    type: job.source,
    title: creativeTitle,
    brand,
    channel,
    ratio: job.ratio,
    badgeLabel,
    status: 'Ready',
    ageLabel: 'Just now',
    duration: job.duration,
    image: job.previewImage,
    promptOrScript: job.prompt,
    createdAt: new Date(job.startedAt || Date.now()).toISOString(),
  };

  const socialPreviewItem: SocialPreviewItem = {
    id: creativeId,
    adType: job.source === 'image' ? 'image' : 'video',
    title: creativeTitle,
    brand,
    image: job.previewImage,
    ratio: job.ratio,
    duration: job.duration,
    primaryCopy: job.prompt,
    bannerHeadline: job.variations[0] || creativeTitle,
    returnTo,
  };

  const ugcSocialPreviewItem: UgcSocialPreviewItem = {
    id: creativeId,
    title: creativeTitle,
    brand,
    actorName,
    image: job.previewImage,
    ratio: job.ratio,
    duration: job.duration ?? '15s',
    hookQuote: job.prompt,
    prompt: job.prompt,
    voiceStyle: job.modelOrVoice,
    returnTo: '/ugc-ads',
  };

  const imageEditorSeed: ImageEditorSeed = {
    id: creativeId,
    title: job.variations[0] || creativeTitle,
    brand,
    image: job.previewImage,
    ratio: job.ratio,
    headline: job.variations[0] || creativeTitle,
    primaryCopy: job.prompt,
    returnTo: '/ai-image-ads',
  };

  const videoDeckItem: VideoDeckAdItem = {
    id: creativeId,
    title: job.variations[0] || creativeTitle,
    subtitle: brand,
    alt: `Generated video ad — ${creativeTitle}`,
    image: job.previewImage,
    brand,
    ratio: job.ratio,
    duration: job.duration ?? '15s',
    resolution: '1080p',
    prompt: job.prompt,
  };

  return {
    creativeId,
    creativeTitle,
    exportStatus: 'High-Res Creative Ready',
    brandKitLabel: `${brand} Applied`,
    previewImage: job.previewImage,
    previewAlt: `Generated ad creative preview — ${creativeTitle}`,
    checklist: PRE_PUBLISH_REVIEW_CHECKS,
    destinationsText: buildPublishDestinationsSummary(accounts),
    connectedCount,
    editRoute:
      job.source === 'image'
        ? '/image-ad-editor'
        : job.source === 'ugc'
          ? '/ugc-ads'
          : '/ai-video-ads',
    publishRoute: job.source === 'ugc' ? '/ugc-social-preview' : '/social-preview',
    libraryItem,
    socialPreviewItem,
    ugcSocialPreviewItem,
    imageEditorSeed,
    videoDeckItem,
  };
}

export function getGenerationProgressSnapshot(
  rawPercent: number,
  source: GenerationSource,
  variations: readonly [string, string, string, string],
): GenerationProgressSnapshot {
  const percent = Math.max(0, Math.min(100, Math.round(rawPercent)));
  const isComplete = percent >= 100;

  let stepNumber: 1 | 2 | 3 | 4 = 1;
  let stepStatuses: readonly [
    PipelineStepStatus,
    PipelineStepStatus,
    PipelineStepStatus,
    PipelineStepStatus,
  ] = ['active', 'queued', 'queued', 'queued'];

  if (isComplete) {
    stepNumber = 4;
    stepStatuses = ['done', 'done', 'done', 'done'];
  } else if (percent >= 82) {
    stepNumber = 4;
    stepStatuses = ['done', 'done', 'done', 'active'];
  } else if (percent >= 48) {
    stepNumber = 3;
    stepStatuses = ['done', 'done', 'active', 'queued'];
  } else if (percent >= 24) {
    stepNumber = 2;
    stepStatuses = ['done', 'active', 'queued', 'queued'];
  }

  let activeStepCopy = '';
  if (isComplete) {
    activeStepCopy = 'Step 4 of 4 — All 4 variations ready to review & publish';
  } else if (stepNumber === 1) {
    activeStepCopy = 'Step 1 of 4 — Applying brand kit palette, logo & guidelines';
  } else if (stepNumber === 2) {
    activeStepCopy =
      source === 'image'
        ? 'Step 2 of 4 — Planning static layout & safe-zone copy hierarchy'
        : 'Step 2 of 4 — Structuring opening hook & scene transitions';
  } else if (stepNumber === 3) {
    activeStepCopy =
      source === 'image'
        ? 'Step 3 of 4 — Rendering static ad layouts & safe-zone copy'
        : source === 'ugc'
          ? 'Step 3 of 4 — Lip-syncing AI creator & kinetic captions'
          : 'Step 3 of 4 — Rendering video scenes & motion';
  } else {
    activeStepCopy =
      source === 'image'
        ? 'Step 4 of 4 — Polishing typography & preparing high-res export'
        : 'Step 4 of 4 — Finalizing captions, audio mix & social export';
  }

  const remainingSeconds = isComplete ? 0 : Math.max(1, Math.ceil(((100 - percent) / 100) * 12));
  const remainingLabel = isComplete ? 'Complete' : `~${remainingSeconds}s left`;

  const card0Ready = percent >= 32;
  const card1Ready = percent >= 68;
  const card2Ready = percent >= 88;
  const card3Ready = isComplete;

  const variationCards: GenerationVariationCardState[] = [
    {
      index: 0,
      title: variations[0],
      status: card0Ready ? 'ready' : 'rendering',
      percent: card0Ready ? 100 : Math.min(96, Math.max(28, Math.round((percent / 32) * 100))),
      etaLabel: card0Ready ? 'Ready' : '~2s',
    },
    {
      index: 1,
      title: variations[1],
      status: card1Ready ? 'ready' : percent >= 25 ? 'rendering' : 'queued',
      percent: card1Ready
        ? 100
        : percent >= 25
          ? Math.min(95, Math.round(((percent - 20) / 48) * 100))
          : 0,
      etaLabel: card1Ready ? 'Ready' : percent >= 25 ? '~4s' : '~8s',
    },
    {
      index: 2,
      title: variations[2],
      status: card2Ready ? 'ready' : percent >= 50 ? 'rendering' : 'queued',
      percent: card2Ready
        ? 100
        : percent >= 50
          ? Math.min(94, Math.round(((percent - 45) / 43) * 100))
          : 0,
      etaLabel: card2Ready ? 'Ready' : percent >= 50 ? '~3s' : '~10s',
    },
    {
      index: 3,
      title: variations[3],
      status: card3Ready ? 'ready' : percent >= 76 ? 'rendering' : 'queued',
      percent: card3Ready
        ? 100
        : percent >= 76
          ? Math.min(96, Math.round(((percent - 72) / 28) * 100))
          : 0,
      etaLabel: card3Ready ? 'Ready' : percent >= 76 ? '~1s' : '~12s',
    },
  ];

  const readyCount = variationCards.filter((card) => card.status === 'ready').length;

  return {
    percent,
    isComplete,
    readyCount,
    stepNumber,
    activeStepCopy,
    remainingLabel,
    stepStatuses,
    variationCards,
  };
}

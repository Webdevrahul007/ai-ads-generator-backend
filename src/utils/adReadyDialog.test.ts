import test from 'node:test';
import assert from 'node:assert/strict';
import type { GenerationJob, SocialAccountItem } from '../types';
import {
  buildAdReadyCreativeTitle,
  buildAdReadyDialogViewModel,
  buildPublishDestinationsSummary,
  getGenerationProgressSnapshot,
} from './adReadyDialog';

const SAMPLE_ACCOUNTS: SocialAccountItem[] = [
  {
    id: 'meta',
    name: 'Meta Ads Manager',
    handleOrSummary: 'Velo Nord Ad Account',
    channelSpec: 'Facebook & IG Feed',
    connected: true,
    iconBg: 'blue',
    iconKey: 'meta',
  },
  {
    id: 'tiktok',
    name: 'TikTok Ads Manager',
    handleOrSummary: '@velonord.official',
    channelSpec: '9:16 Spark & In-Feed',
    connected: true,
    iconBg: 'yellow',
    iconKey: 'tiktok',
  },
  {
    id: 'youtube',
    name: 'Google & YouTube Ads',
    handleOrSummary: 'Velo Nord Performance',
    channelSpec: 'In-Stream & Shorts',
    connected: true,
    iconBg: 'mint',
    iconKey: 'youtube',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn Ads',
    handleOrSummary: 'B2B Pipeline',
    channelSpec: 'B2B',
    connected: false,
    iconBg: 'blue',
    iconKey: 'linkedin',
  },
];

const SAMPLE_IMAGE_JOB: GenerationJob = {
  source: 'image',
  brand: 'Velo Nord',
  ratio: '4:5',
  modelOrVoice: 'Flux Pro model',
  modeLabel: 'Text to Image',
  prompt: 'Clean sunlit studio lifestyle photo of Velo Nord commuter e-bike.',
  previewImage: '/assets/sample.jpg',
  variations: [
    'Spring Launch Ad',
    'Editorial Feature Grid',
    'Bold Price Slash Offer',
    'Minimalist Badge Cut',
  ],
  startedAt: 1730000000000,
};

test('buildPublishDestinationsSummary matches reference phrasing for default connected accounts', () => {
  assert.equal(
    buildPublishDestinationsSummary(SAMPLE_ACCOUNTS),
    'Connected to Meta (Feed & Reels), TikTok Ads, and YouTube.',
  );

  assert.equal(
    buildPublishDestinationsSummary(SAMPLE_ACCOUNTS.slice(0, 2)),
    'Connected to Meta (Feed & Reels) and TikTok Ads.',
  );

  assert.equal(
    buildPublishDestinationsSummary(SAMPLE_ACCOUNTS.slice(0, 1)),
    'Connected to Meta (Feed & Reels).',
  );

  assert.equal(
    buildPublishDestinationsSummary(SAMPLE_ACCOUNTS.map((a) => ({ ...a, connected: false }))),
    'No social accounts connected yet. Connect a channel to publish directly.',
  );
});

test('buildAdReadyCreativeTitle avoids duplicating brand prefix', () => {
  assert.equal(buildAdReadyCreativeTitle(SAMPLE_IMAGE_JOB), 'Velo Nord — Spring Launch Ad');
  assert.equal(
    buildAdReadyCreativeTitle({
      ...SAMPLE_IMAGE_JOB,
      variations: ['Velo Nord — Spring Launch Ad', 'B', 'C', 'D'],
    }),
    'Velo Nord — Spring Launch Ad',
  );
});

test('buildAdReadyDialogViewModel builds routes and payloads for image, video, and ugc', () => {
  const imageVm = buildAdReadyDialogViewModel(SAMPLE_IMAGE_JOB, SAMPLE_ACCOUNTS);
  assert.equal(imageVm.creativeTitle, 'Velo Nord — Spring Launch Ad');
  assert.equal(imageVm.exportStatus, 'High-Res Creative Ready');
  assert.equal(imageVm.brandKitLabel, 'Velo Nord Applied');
  assert.equal(imageVm.editRoute, '/image-ad-editor');
  assert.equal(imageVm.publishRoute, '/social-preview');
  assert.equal(imageVm.checklist.length, 3);
  assert.equal(imageVm.libraryItem.type, 'image');
  assert.equal(imageVm.socialPreviewItem.adType, 'image');

  const ugcVm = buildAdReadyDialogViewModel(
    {
      ...SAMPLE_IMAGE_JOB,
      source: 'ugc',
      duration: '15s',
      variations: ['Maya · Hook take 1', 'Maya · Demo', 'Maya · Captions', 'Maya · CTA'],
    },
    SAMPLE_ACCOUNTS,
  );
  assert.equal(ugcVm.editRoute, '/ugc-ads');
  assert.equal(ugcVm.publishRoute, '/ugc-social-preview');
  assert.equal(ugcVm.ugcSocialPreviewItem.actorName, 'Maya');

  const videoVm = buildAdReadyDialogViewModel(
    {
      ...SAMPLE_IMAGE_JOB,
      source: 'video',
      duration: '15s',
    },
    SAMPLE_ACCOUNTS,
  );
  assert.equal(videoVm.editRoute, '/ai-video-ads');
  assert.equal(videoVm.publishRoute, '/social-preview');
  assert.equal(videoVm.socialPreviewItem.adType, 'video');
});

test('getGenerationProgressSnapshot transitions cleanly from queued to 100% complete', () => {
  const start = getGenerationProgressSnapshot(18, 'image', SAMPLE_IMAGE_JOB.variations);
  assert.equal(start.isComplete, false);
  assert.equal(start.stepNumber, 1);
  assert.equal(start.readyCount, 0);

  const mid = getGenerationProgressSnapshot(68, 'ugc', SAMPLE_IMAGE_JOB.variations);
  assert.equal(mid.isComplete, false);
  assert.equal(mid.stepNumber, 3);
  assert.equal(mid.readyCount, 2);
  assert.deepEqual(mid.stepStatuses, ['done', 'done', 'active', 'queued']);

  const done = getGenerationProgressSnapshot(100, 'video', SAMPLE_IMAGE_JOB.variations);
  assert.equal(done.isComplete, true);
  assert.equal(done.stepNumber, 4);
  assert.equal(done.readyCount, 4);
  assert.equal(done.remainingLabel, 'Complete');
  assert.deepEqual(done.stepStatuses, ['done', 'done', 'done', 'done']);
  assert.equal(
    done.variationCards.every((card) => card.status === 'ready' && card.percent === 100),
    true,
  );
});

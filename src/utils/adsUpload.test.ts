import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdsUploadPageOptions,
  buildTrackedDestinationUrl,
  createDraftFromSocialPreview,
  createInitialAdsUploadDraft,
  createPublishedCampaignRecord,
  extractPreviewDomain,
  resolvePageAvatar,
  validateAdsUploadStep,
  validateFullAdsUploadDraft,
} from './adsUpload.ts';

describe('adsUpload utilities', () => {
  it('extracts uppercase hostnames cleanly for Smart Preview link strip', () => {
    assert.equal(
      extractPreviewDomain('https://www.aihealthcaremarketing.com/landing?ref=1'),
      'AIHEALTHCAREMARKETING.COM',
    );
    assert.equal(extractPreviewDomain('velonord.com/bikes'), 'VELONORD.COM');
    assert.equal(extractPreviewDomain('   '), 'AIHEALTHCAREMARKETING.COM');
  });

  it('builds tracked destination URLs without duplicating query delimiters', () => {
    assert.equal(
      buildTrackedDestinationUrl(
        'https://aihealthcaremarketing.com',
        'utm_source=adcrex&utm_medium=ai_ad',
      ),
      'https://aihealthcaremarketing.com?utm_source=adcrex&utm_medium=ai_ad',
    );
    assert.equal(
      buildTrackedDestinationUrl(
        'https://aihealthcaremarketing.com?ref=home',
        '?utm_source=adcrex',
      ),
      'https://aihealthcaremarketing.com?ref=home&utm_source=adcrex',
    );
    assert.equal(
      buildTrackedDestinationUrl('velonord.com', ''),
      'https://velonord.com',
    );
  });

  it('validates the initial draft cleanly across all steps', () => {
    const draft = createInitialAdsUploadDraft();
    const result = validateFullAdsUploadDraft(draft);
    assert.equal(result.valid, true);
    assert.equal(result.firstInvalidStep, null);
    assert.deepEqual(result.errors, {});
  });

  it('detects missing required fields on each step and identifies the first invalid step', () => {
    const base = createInitialAdsUploadDraft();

    const step1Errors = validateAdsUploadStep(1, { ...base, campaignName: '  ' });
    assert.ok(step1Errors.campaignName);

    const step2Errors = validateAdsUploadStep(2, {
      ...base,
      adSetName: '',
      destinationUrl: 'not-a-domain',
    });
    assert.ok(step2Errors.adSetName);
    assert.ok(step2Errors.destinationUrl);

    const step3Errors = validateAdsUploadStep(3, {
      ...base,
      adName: '',
      primaryText: '   ',
    });
    assert.ok(step3Errors.adName);
    assert.ok(step3Errors.primaryText);

    const fullResult = validateFullAdsUploadDraft({
      ...base,
      adSetName: '',
      adName: '',
    });
    assert.equal(fullResult.valid, false);
    assert.equal(fullResult.firstInvalidStep, 2);
  });

  it('creates a published campaign record with resolved tracking URL and resolves page avatar', () => {
    const draft = createInitialAdsUploadDraft();
    const fixedDate = new Date('2026-12-14T18:20:00.000Z');
    const record = createPublishedCampaignRecord(draft, 'Meta Ads · #48219', fixedDate);

    assert.equal(record.id, `ad-pub-${fixedDate.getTime()}`);
    assert.equal(record.campaignName, 'Ai Healthcare Marketing — Q4 Leads');
    assert.equal(
      record.finalUrl,
      'https://aihealthcaremarketing.com?utm_source=adcrex&utm_medium=ai_ad',
    );
    assert.equal(record.publishedAt, '2026-12-14T18:20:00.000Z');
    assert.ok(resolvePageAvatar('Velo Nord').includes('ad_commuter_ebike'));
    assert.ok(resolvePageAvatar('Unknown Page').includes('ads_upload_avatar'));
  });

  it('builds a prefilled draft and dynamic page list from a Social Preview seed', () => {
    const draft = createDraftFromSocialPreview({
      adName: 'Sunlit Commuter Hero · Velo Nord',
      brand: 'Dewy Lab',
      primaryText: 'Dermatologist-tested brightening serum for 7-day radiance.',
      mediaUrl: '/src/assets/images/ad_skincare_glow_1796835762082.jpg',
      destinationUrl: 'https://dewylab.com',
      accountLabel: 'Meta Ads · #48219',
      returnTo: '/social-preview',
    });

    assert.equal(draft.adName, 'Sunlit Commuter Hero · Velo Nord');
    assert.equal(draft.page, 'Dewy Lab');
    assert.equal(draft.destinationUrl, 'https://dewylab.com');
    assert.equal(draft.mediaUrl, '/src/assets/images/ad_skincare_glow_1796835762082.jpg');

    const options = buildAdsUploadPageOptions(draft.page, draft.mediaUrl);
    assert.equal(options[0]?.name, 'Dewy Lab');
    assert.equal(options.length, 4);
  });
});

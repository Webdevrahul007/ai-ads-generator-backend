import { useEffect, useMemo, useRef, useState } from 'react';
import { useAdCrexStore } from '../hooks/useAdCrexStore';
import {
  buildAdsUploadPageOptions,
  createDraftFromSocialPreview,
  createInitialAdsUploadDraft,
  createPublishedCampaignRecord,
  DEFAULT_ADS_UPLOAD_CREATIVE,
  extractPreviewDomain,
  readStorage,
  resolvePageAvatar,
  STORAGE_KEYS,
  validateAdsUploadStep,
  validateFullAdsUploadDraft,
  writeStorage,
  type AdsUploadDraft,
  type AdsUploadSeed,
  type AdsUploadStep,
  type AdsUploadValidationErrors,
  type PublishedAdCampaign,
} from '../utils';
import {
  AdCreativeSection,
  AdSetTargetingSection,
  AdsUploadFooterActions,
  AdsUploadStepperRail,
  CampaignSetupSection,
  SmartPreviewSidebar,
} from './AdsUpload/sections';

const DEFAULT_ACCOUNT_TITLE = 'Meta Ads · #48219';

export function AdsUploadPage() {
  const { showToast, socialAccounts } = useAdCrexStore();

  const [seed] = useState<AdsUploadSeed | null>(() =>
    readStorage<AdsUploadSeed | null>(STORAGE_KEYS.adsUploadSeed, null),
  );
  const [currentStep, setCurrentStep] = useState<AdsUploadStep>(3);
  const [draft, setDraft] = useState<AdsUploadDraft>(() =>
    seed ? createDraftFromSocialPreview(seed) : createInitialAdsUploadDraft(),
  );
  const [errors, setErrors] = useState<AdsUploadValidationErrors>({});
  const [justPublished, setJustPublished] = useState(false);
  const [publishedCampaigns, setPublishedCampaigns] = useState<PublishedAdCampaign[]>(() =>
    readStorage<PublishedAdCampaign[]>(STORAGE_KEYS.publishedAds, []),
  );

  const objectUrlRef = useRef<string | null>(null);
  const publishResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.publishedAds, publishedCampaigns);
  }, [publishedCampaigns]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      if (publishResetTimerRef.current) {
        window.clearTimeout(publishResetTimerRef.current);
      }
    };
  }, []);

  const accountTitle = seed?.accountLabel || DEFAULT_ACCOUNT_TITLE;
  const backTo = seed?.returnTo || '/social-preview';
  const defaultMediaUrl = seed?.mediaUrl || DEFAULT_ADS_UPLOAD_CREATIVE;

  const pageOptions = useMemo(
    () => buildAdsUploadPageOptions(draft.page, seed?.mediaUrl),
    [draft.page, seed?.mediaUrl],
  );

  const metaConnected = useMemo(
    () => socialAccounts.find((account) => account.id === 'meta')?.connected ?? true,
    [socialAccounts],
  );

  const previewDomain = useMemo(
    () => extractPreviewDomain(draft.destinationUrl),
    [draft.destinationUrl],
  );

  const pageAvatarUrl = useMemo(
    () => resolvePageAvatar(draft.page, pageOptions),
    [draft.page, pageOptions],
  );

  const stepHasError = useMemo<Record<AdsUploadStep, boolean>>(
    () => ({
      1: Boolean(errors.campaignName || errors.campaignObjective),
      2: Boolean(errors.adSetName || errors.destinationUrl),
      3: Boolean(errors.adName || errors.primaryText || errors.page),
    }),
    [errors],
  );

  const updateDraft = (patch: Partial<AdsUploadDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(patch) as (keyof AdsUploadDraft)[]) {
        if (key in next) {
          delete next[key as keyof AdsUploadValidationErrors];
        }
      }
      return next;
    });
  };

  const handleReplaceMedia = (file: File) => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;

    const mediaKind = file.type.startsWith('video/') ? 'video' : 'image';
    setDraft((prev) => ({
      ...prev,
      mediaUrl: nextUrl,
      mediaKind,
      mediaFileName: file.name,
    }));
    showToast(`Loaded "${file.name}" into Smart Preview`);
  };

  const handleResetMedia = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setDraft((prev) => ({
      ...prev,
      mediaUrl: defaultMediaUrl,
      mediaKind: 'image',
      mediaFileName: null,
    }));
    showToast('Restored default ad creative');
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as AdsUploadStep);
    }
  };

  const handlePrimaryAction = () => {
    if (currentStep < 3) {
      const stepErrors = validateAdsUploadStep(currentStep, draft);
      if (Object.keys(stepErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...stepErrors }));
        showToast('Please complete the required fields to continue');
        return;
      }
      setCurrentStep((prev) => (prev + 1) as AdsUploadStep);
      return;
    }

    const validation = validateFullAdsUploadDraft(draft);
    if (!validation.valid) {
      setErrors(validation.errors);
      if (validation.firstInvalidStep && validation.firstInvalidStep !== currentStep) {
        setCurrentStep(validation.firstInvalidStep);
      }
      showToast('Please complete all required campaign fields before publishing');
      return;
    }

    const record = createPublishedCampaignRecord(draft, accountTitle);
    setPublishedCampaigns((prev) => [record, ...prev]);
    setJustPublished(true);
    showToast(`Published "${record.adName}" to ${accountTitle}`);

    if (publishResetTimerRef.current) {
      window.clearTimeout(publishResetTimerRef.current);
    }
    publishResetTimerRef.current = window.setTimeout(() => {
      setJustPublished(false);
    }, 2500);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 overflow-x-clip bg-light-surface text-light-on-surface">
      <AdsUploadStepperRail
        currentStep={currentStep}
        onSelectStep={setCurrentStep}
        stepHasError={stepHasError}
        accountTitle={accountTitle}
        accountBrand={draft.page}
        accountStatusLabel={metaConnected ? 'Ready' : 'Draft'}
        backTo={backTo}
      />

      <main className="lg:col-span-5 p-5 sm:p-6 lg:p-8 flex flex-col justify-between gap-6">
        {currentStep === 1 && (
          <CampaignSetupSection draft={draft} errors={errors} onUpdate={updateDraft} />
        )}
        {currentStep === 2 && (
          <AdSetTargetingSection draft={draft} errors={errors} onUpdate={updateDraft} />
        )}
        {currentStep === 3 && (
          <AdCreativeSection
            draft={draft}
            errors={errors}
            pageOptions={pageOptions}
            onUpdate={updateDraft}
          />
        )}

        <AdsUploadFooterActions
          currentStep={currentStep}
          justPublished={justPublished}
          lastPublished={publishedCampaigns[0] ?? null}
          onPrevious={handlePrevious}
          onPrimaryAction={handlePrimaryAction}
        />
      </main>

      <SmartPreviewSidebar
        pageName={draft.page}
        pageAvatarUrl={pageAvatarUrl}
        primaryText={draft.primaryText}
        mediaUrl={draft.mediaUrl}
        mediaKind={draft.mediaKind}
        mediaFileName={draft.mediaFileName}
        previewDomain={previewDomain}
        callToAction={draft.callToAction}
        onReplaceMedia={handleReplaceMedia}
        onResetMedia={handleResetMedia}
      />
    </div>
  );
}

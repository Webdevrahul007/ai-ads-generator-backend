import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_BRAND_KITS,
  DEFAULT_SUBSCRIPTION,
  DEFAULT_USER_PROFILE,
  INITIAL_IMAGE_DECK_ITEMS,
  INITIAL_LIBRARY_ITEMS,
  INITIAL_PRODUCTS,
  INITIAL_SOCIAL_ACCOUNTS,
  INITIAL_UGC_DECK_ITEMS,
  INITIAL_VIDEO_DECK_ITEMS,
  PRICING_TIERS,
  type BrandKit,
  type ImageDeckAdItem,
  type NotificationPrefsState,
  type ProductItem,
  type SocialAccountItem,
  type SubscriptionState,
  type UgcDeckAdItem,
  type UserProfileState,
  type VideoDeckAdItem,
} from '../assets/catalog';
import type { CanvasLayer, ImageEditorSeed } from '../lib/svgCanvasEditor';
import type {
  AdCrexContextValue,
  GenerationJob,
  ImageAdsPreferredView,
  LibraryItem,
  PlanPurchaseOutcome,
  PublicShareRecord,
  SeoBlogPost,
  SocialPreviewItem,
  ThemePreference,
  TrackingDefaultsState,
  UgcAdsPreferredView,
  UgcDraftState,
  UgcSocialPreviewItem,
  UpgradeBillingCycle,
  UpgradePlanId,
  VideoAdsPreferredView,
  VideoPreviewTarget,
} from '../types';
import {
  addLoadingTask,
  buildPlanPurchaseFailedOutcome,
  buildPlanPurchaseSuccessOutcome,
  DEFAULT_UGC_SCRIPT,
  formatCheckoutMoney,
  getPlanCreditsAllocation,
  getUpgradePlanById,
  getUpgradePlanPrice,
  INITIAL_SEO_BLOG_POSTS,
  isDeclinedTestCard,
  isThemePreference,
  publishAllSeoPosts,
  publishSeoPostById,
  readStorage,
  removeLoadingTask,
  resolveImageAdsView,
  resolvePublicShareById,
  resolveTheme,
  resolveUgcAdsView,
  resolveVideoAdsView,
  SEEDED_PUBLIC_SHARES,
  STORAGE_KEYS,
  toggleSavedLibraryItem,
  writeStorage,
  type GlobalLoadingMode,
  type GlobalLoadingTask,
} from '../utils';
import {
  DEFAULT_GENERATION_JOB,
  DEFAULT_IMAGE_EDITOR_TARGET,
  DEFAULT_SOCIAL_PREVIEW_ITEM,
  DEFAULT_UGC_SOCIAL_PREVIEW_ITEM,
} from './storeDefaults';

export type {
  GenerationJob,
  SocialPreviewItem,
  TrackingDefaultsState,
  UgcDraftState,
  UgcSocialPreviewItem,
  VideoPreviewTarget,
};

const AdCrexContext = createContext<AdCrexContextValue | null>(null);

export function AdCrexProvider({ children }: { children: React.ReactNode }) {
  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>(() =>
    readStorage<LibraryItem[]>(STORAGE_KEYS.library, INITIAL_LIBRARY_ITEMS),
  );

  const [brandKits, setBrandKits] = useState<BrandKit[]>(() =>
    readStorage<BrandKit[]>(STORAGE_KEYS.brandKits, DEFAULT_BRAND_KITS),
  );

  const [activeBrandKitId, setActiveBrandKitId] = useState<string>(
    () => readStorage<BrandKit[]>(STORAGE_KEYS.brandKits, DEFAULT_BRAND_KITS)[0]?.id ?? 'velo',
  );

  const [products, setProducts] = useState<ProductItem[]>(() =>
    readStorage<ProductItem[]>(STORAGE_KEYS.products, INITIAL_PRODUCTS),
  );

  const [socialAccounts, setSocialAccounts] = useState<SocialAccountItem[]>(() =>
    readStorage<SocialAccountItem[]>(STORAGE_KEYS.socialAccounts, INITIAL_SOCIAL_ACCOUNTS),
  );

  const [trackingDefaults, setTrackingDefaults] = useState<TrackingDefaultsState>(() =>
    readStorage<TrackingDefaultsState>(STORAGE_KEYS.trackingDefaults, {
      autoTagUtms: true,
      syncRoasMetrics: true,
      sparkAdCodes: false,
    }),
  );

  const [subscription, setSubscription] = useState<SubscriptionState>(() =>
    readStorage<SubscriptionState>(STORAGE_KEYS.subscription, DEFAULT_SUBSCRIPTION),
  );
  const [lastPurchaseOutcome, setLastPurchaseOutcome] = useState<PlanPurchaseOutcome | null>(() =>
    readStorage<PlanPurchaseOutcome | null>(STORAGE_KEYS.lastPurchaseOutcome, null),
  );

  const [userProfile, setUserProfile] = useState<UserProfileState>(() =>
    readStorage<UserProfileState>(STORAGE_KEYS.userProfile, DEFAULT_USER_PROFILE),
  );

  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPrefsState>(() =>
    readStorage<NotificationPrefsState>(STORAGE_KEYS.notificationPrefs, {
      renderComplete: true,
      weeklyDigest: true,
      competitorRadar: false,
    }),
  );

  const [shopifyDomain, setShopifyDomain] = useState<string | null>(() =>
    readStorage<string | null>(STORAGE_KEYS.shopify, null),
  );

  const [language, setLanguageState] = useState<string>(() =>
    readStorage<string>(STORAGE_KEYS.language, 'EN'),
  );

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [ugcDraft, setUgcDraft] = useState<UgcDraftState>({
    actorId: 'hanna',
    script: DEFAULT_UGC_SCRIPT,
    inputMode: 'text',
    audioFileName: null,
    ratio: '9:16',
    brandKit: 'Velo Nord',
    voice: 'Hanna · Warm',
    captionsOn: false,
  });

  const [shopifyModalOpen, setShopifyModalOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const [videoPreview, setVideoPreview] = useState<VideoPreviewTarget | null>(null);
  const [activeGenerationJob, setActiveGenerationJob] = useState<GenerationJob>(
    DEFAULT_GENERATION_JOB,
  );
  const [socialPreviewItem, setSocialPreviewItem] = useState<SocialPreviewItem>(() =>
    readStorage<SocialPreviewItem>(STORAGE_KEYS.socialPreview, DEFAULT_SOCIAL_PREVIEW_ITEM),
  );
  const [ugcSocialPreviewItem, setUgcSocialPreviewItem] = useState<UgcSocialPreviewItem>(() =>
    readStorage<UgcSocialPreviewItem>(
      STORAGE_KEYS.ugcSocialPreview,
      DEFAULT_UGC_SOCIAL_PREVIEW_ITEM,
    ),
  );
  const [imageEditorTarget, setImageEditorTarget] = useState<ImageEditorSeed>(
    DEFAULT_IMAGE_EDITOR_TARGET,
  );
  const [savedImageCanvasLayers, setSavedImageCanvasLayers] = useState<
    Record<string, CanvasLayer[]>
  >(() => readStorage<Record<string, CanvasLayer[]>>(STORAGE_KEYS.imageCanvasLayers, {}));
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(() => {
    const stored = readStorage<unknown>(STORAGE_KEYS.theme, 'light');
    return isThemePreference(stored) ? stored : 'light';
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [hasGeneratedVideoAds, setHasGeneratedVideoAds] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.hasGeneratedVideoAds, true),
  );
  const [videoAdsPreferredView, setVideoAdsPreferredViewState] =
    useState<VideoAdsPreferredView>('auto');
  const [generatedVideoDeck, setGeneratedVideoDeck] = useState<VideoDeckAdItem[]>(() =>
    readStorage<VideoDeckAdItem[]>(STORAGE_KEYS.videoDeck, INITIAL_VIDEO_DECK_ITEMS),
  );
  const [editingVideoDeckItem, setEditingVideoDeckItem] = useState<VideoDeckAdItem | null>(null);
  const [hasGeneratedImageAds, setHasGeneratedImageAds] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.hasGeneratedImageAds, true),
  );
  const [imageAdsPreferredView, setImageAdsPreferredViewState] =
    useState<ImageAdsPreferredView>('auto');
  const [generatedImageDeck, setGeneratedImageDeck] = useState<ImageDeckAdItem[]>(() =>
    readStorage<ImageDeckAdItem[]>(STORAGE_KEYS.imageDeck, INITIAL_IMAGE_DECK_ITEMS),
  );
  const [editingImageDeckItem, setEditingImageDeckItem] = useState<ImageDeckAdItem | null>(null);
  const [hasGeneratedUgcAds, setHasGeneratedUgcAds] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.hasGeneratedUgcAds, true),
  );
  const [ugcAdsPreferredView, setUgcAdsPreferredViewState] = useState<UgcAdsPreferredView>('auto');
  const [generatedUgcDeck, setGeneratedUgcDeck] = useState<UgcDeckAdItem[]>(() =>
    readStorage<UgcDeckAdItem[]>(STORAGE_KEYS.ugcDeck, INITIAL_UGC_DECK_ITEMS),
  );
  const [ugcAvatarModalOpen, setUgcAvatarModalOpen] = useState(false);
  const [seoBlogPosts, setSeoBlogPosts] = useState<SeoBlogPost[]>(() =>
    readStorage<SeoBlogPost[]>(STORAGE_KEYS.seoBlogPosts, INITIAL_SEO_BLOG_POSTS),
  );
  const [publicShares, setPublicShares] = useState<Record<string, PublicShareRecord>>(() => ({
    ...SEEDED_PUBLIC_SHARES,
    ...readStorage<Record<string, PublicShareRecord>>(STORAGE_KEYS.publicShares, {}),
  }));
  const [toast, setToast] = useState<string | null>(null);
  const [loadingTasks, setLoadingTasks] = useState<GlobalLoadingTask[]>([]);

  const resolvedTheme = resolveTheme(themePreference, systemPrefersDark);
  const resolvedVideoAdsView = resolveVideoAdsView(hasGeneratedVideoAds, videoAdsPreferredView);
  const resolvedImageAdsView = resolveImageAdsView(hasGeneratedImageAds, imageAdsPreferredView);
  const resolvedUgcAdsView = resolveUgcAdsView(hasGeneratedUgcAds, ugcAdsPreferredView);

  useEffect(() => writeStorage(STORAGE_KEYS.library, libraryItems), [libraryItems]);
  useEffect(() => writeStorage(STORAGE_KEYS.brandKits, brandKits), [brandKits]);
  useEffect(() => writeStorage(STORAGE_KEYS.products, products), [products]);
  useEffect(() => writeStorage(STORAGE_KEYS.socialAccounts, socialAccounts), [socialAccounts]);
  useEffect(() => writeStorage(STORAGE_KEYS.trackingDefaults, trackingDefaults), [trackingDefaults]);
  useEffect(() => writeStorage(STORAGE_KEYS.subscription, subscription), [subscription]);
  useEffect(
    () => writeStorage(STORAGE_KEYS.lastPurchaseOutcome, lastPurchaseOutcome),
    [lastPurchaseOutcome],
  );
  useEffect(() => writeStorage(STORAGE_KEYS.userProfile, userProfile), [userProfile]);
  useEffect(() => writeStorage(STORAGE_KEYS.notificationPrefs, notificationPrefs), [notificationPrefs]);
  useEffect(() => writeStorage(STORAGE_KEYS.shopify, shopifyDomain), [shopifyDomain]);
  useEffect(() => writeStorage(STORAGE_KEYS.language, language), [language]);
  useEffect(() => writeStorage(STORAGE_KEYS.theme, themePreference), [themePreference]);
  useEffect(
    () => writeStorage(STORAGE_KEYS.hasGeneratedVideoAds, hasGeneratedVideoAds),
    [hasGeneratedVideoAds],
  );
  useEffect(() => writeStorage(STORAGE_KEYS.videoDeck, generatedVideoDeck), [generatedVideoDeck]);
  useEffect(
    () => writeStorage(STORAGE_KEYS.hasGeneratedImageAds, hasGeneratedImageAds),
    [hasGeneratedImageAds],
  );
  useEffect(() => writeStorage(STORAGE_KEYS.imageDeck, generatedImageDeck), [generatedImageDeck]);
  useEffect(
    () => writeStorage(STORAGE_KEYS.hasGeneratedUgcAds, hasGeneratedUgcAds),
    [hasGeneratedUgcAds],
  );
  useEffect(() => writeStorage(STORAGE_KEYS.ugcDeck, generatedUgcDeck), [generatedUgcDeck]);
  useEffect(
    () => writeStorage(STORAGE_KEYS.imageCanvasLayers, savedImageCanvasLayers),
    [savedImageCanvasLayers],
  );
  useEffect(
    () => writeStorage(STORAGE_KEYS.socialPreview, socialPreviewItem),
    [socialPreviewItem],
  );
  useEffect(
    () => writeStorage(STORAGE_KEYS.ugcSocialPreview, ugcSocialPreviewItem),
    [ugcSocialPreviewItem],
  );
  useEffect(() => writeStorage(STORAGE_KEYS.seoBlogPosts, seoBlogPosts), [seoBlogPosts]);
  useEffect(() => writeStorage(STORAGE_KEYS.publicShares, publicShares), [publicShares]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };
    setSystemPrefersDark(media.matches);
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
  }, [resolvedTheme]);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  const startGlobalLoading = useCallback(
    (options?: { id?: string; label?: string; mode?: GlobalLoadingMode }) => {
      const id =
        options?.id ?? `load-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const task: GlobalLoadingTask = {
        id,
        mode: options?.mode ?? 'bar',
        label: options?.label ?? null,
        startedAt: Date.now(),
      };
      setLoadingTasks((prev) => addLoadingTask(prev, task));
      return id;
    },
    [],
  );

  const stopGlobalLoading = useCallback((id: string) => {
    setLoadingTasks((prev) => removeLoadingTask(prev, id));
  }, []);

  const trackAsyncLoading = useCallback(
    async <T,>(
      taskFn: () => Promise<T>,
      options?: { id?: string; label?: string; mode?: GlobalLoadingMode },
    ): Promise<T> => {
      const id = startGlobalLoading(options);
      try {
        return await taskFn();
      } finally {
        stopGlobalLoading(id);
      }
    },
    [startGlobalLoading, stopGlobalLoading],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const toggleSaveToLibrary = useCallback((item: LibraryItem) => {
    let savedNow = false;
    setLibraryItems((prev) => {
      const result = toggleSavedLibraryItem(prev, item);
      savedNow = result.saved;
      return result.items;
    });
    return savedNow;
  }, []);

  const addToLibrary = useCallback((item: LibraryItem) => {
    setLibraryItems((prev) => {
      if (prev.some((existing) => existing.id === item.id)) return prev;
      return [item, ...prev];
    });
  }, []);

  const isSavedInLibrary = useCallback(
    (id: string) => libraryItems.some((item) => item.id === id),
    [libraryItems],
  );

  const removeFromLibrary = useCallback((id: string) => {
    setLibraryItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addBrandKit = useCallback((kit: Omit<BrandKit, 'id'>) => {
    const created: BrandKit = { ...kit, id: `bk-${Date.now()}` };
    setBrandKits((prev) => [created, ...prev]);
    setActiveBrandKitId(created.id);
    return created;
  }, []);

  const updateBrandKit = useCallback((id: string, patch: Partial<BrandKit>) => {
    setBrandKits((prev) =>
      prev.map((kit) => (kit.id === id ? { ...kit, ...patch } : kit)),
    );
  }, []);

  const addProduct = useCallback((product: Omit<ProductItem, 'id' | 'adsGenerated'>) => {
    setProducts((prev) => [
      { ...product, id: `prod-${Date.now()}`, adsGenerated: 0 },
      ...prev,
    ]);
  }, []);

  const updateProduct = useCallback((id: string, patch: Partial<ProductItem>) => {
    setProducts((prev) =>
      prev.map((prod) => (prod.id === id ? { ...prod, ...patch } : prod)),
    );
  }, []);

  const toggleSocialAccount = useCallback(
    (id: string) => {
      setSocialAccounts((prev) =>
        prev.map((account) => {
          if (account.id !== id) return account;
          const nextConnected = !account.connected;
          showToast(
            nextConnected
              ? `Connected ${account.name}`
              : `Disconnected ${account.name}`,
          );
          return { ...account, connected: nextConnected };
        }),
      );
    },
    [showToast],
  );

  const toggleTrackingDefault = useCallback((key: keyof TrackingDefaultsState) => {
    setTrackingDefaults((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const setBillingCycle = useCallback((cycle: 'monthly' | 'annual') => {
    setSubscription((prev) => ({ ...prev, billingCycle: cycle }));
  }, []);

  const switchPlan = useCallback(
    (planId: 'starter' | 'growth' | 'agency') => {
      const tier = PRICING_TIERS.find((t) => t.id === planId);
      if (!tier) return;
      setSubscription((prev) => ({
        ...prev,
        planId,
        planName: `${tier.name} Plan`,
        monthlyPrice: tier.monthlyPrice,
        creditsTotal: tier.credits,
        creditsRemaining: Math.max(prev.creditsRemaining, tier.credits),
        autoRenew: true,
      }));
      showToast(`Switched workspace to ${tier.name} Plan`);
    },
    [showToast],
  );

  const purchasePlan = useCallback(
    (planId: UpgradePlanId, billingCycle?: UpgradeBillingCycle): 'success' | 'failed' => {
      const cycle = billingCycle ?? subscription.billingCycle;
      const plan = getUpgradePlanById(planId);
      const price = getUpgradePlanPrice(planId, cycle);
      const creditsUnlocked = getPlanCreditsAllocation(planId);

      if (isDeclinedTestCard(subscription.cardLast4)) {
        const now = new Date();
        const attemptedAt = `${now.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })}, ${String(now.getUTCHours()).padStart(2, '0')}:${String(
          now.getUTCMinutes(),
        ).padStart(2, '0')} UTC`;
        const failedOutcome = buildPlanPurchaseFailedOutcome({
          attemptedPlanId: planId,
          billingCycle: cycle,
          existingPlanName: subscription.planName,
          cardBrand: subscription.cardBrand,
          cardLast4: subscription.cardLast4,
          companyName: subscription.companyName,
          billingEmail: subscription.billingEmail,
          attemptedAt,
        });
        setLastPurchaseOutcome(failedOutcome);
        showToast('Payment declined by issuing bank');
        return 'failed';
      }

      const today = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      const nextRenewal = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString(
        'en-US',
        {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        },
      );
      const invoiceSuffix = String(Math.floor(1000 + (Date.now() % 9000)));
      const invoiceNumber = `#ADC-${new Date().getFullYear()}-${invoiceSuffix}`;
      const amountFormatted = formatCheckoutMoney(price);
      const cycleTitle = cycle === 'annual' ? 'Annual' : 'Monthly';

      const successOutcome = buildPlanPurchaseSuccessOutcome({
        planId,
        billingCycle: cycle,
        previousPlanName: subscription.planName,
        cardBrand: subscription.cardBrand,
        cardLast4: subscription.cardLast4,
        companyName: subscription.companyName,
        billingEmail: subscription.billingEmail,
        autoRenew: true,
        paidOnDate: today,
        nextRenewalDate: nextRenewal,
        invoiceNumber,
      });

      setSubscription((prev) => ({
        ...prev,
        planId,
        planName: `${plan.name} Plan`,
        billingCycle: cycle,
        monthlyPrice: price,
        creditsTotal: creditsUnlocked,
        creditsRemaining: creditsUnlocked,
        nextBillingDate: nextRenewal,
        autoRenew: true,
        invoices: [
          {
            id: `inv-${Date.now()}`,
            date: today,
            description: `${plan.name} Plan — ${cycleTitle}`,
            amount: amountFormatted,
            status: 'Paid',
          },
          ...prev.invoices,
        ],
      }));
      setLastPurchaseOutcome(successOutcome);
      showToast(`Payment confirmed — Welcome to ${plan.name} Plan`);
      return 'success';
    },
    [subscription, showToast],
  );

  const retryFailedPlanPurchase = useCallback((): 'success' | 'failed' => {
    const targetPlanId: UpgradePlanId =
      lastPurchaseOutcome?.status === 'failed' ? lastPurchaseOutcome.planId : 'growth';
    const targetCycle: UpgradeBillingCycle =
      lastPurchaseOutcome?.status === 'failed'
        ? lastPurchaseOutcome.billingCycle
        : subscription.billingCycle;
    return purchasePlan(targetPlanId, targetCycle);
  }, [lastPurchaseOutcome, subscription.billingCycle, purchasePlan]);

  const buyExtraCredits = useCallback(
    (amount: number, priceLabel: string) => {
      const today = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      setSubscription((prev) => ({
        ...prev,
        creditsRemaining: prev.creditsRemaining + amount,
        creditsTotal: prev.creditsTotal + amount,
        invoices: [
          {
            id: `inv-${Date.now()}`,
            date: today,
            description: `${amount} Top-up Credits`,
            amount: priceLabel,
            status: 'Paid',
          },
          ...prev.invoices,
        ],
      }));
      showToast(`Added +${amount} credits to your workspace`);
    },
    [showToast],
  );

  const toggleAutoRenew = useCallback(() => {
    setSubscription((prev) => {
      const next = !prev.autoRenew;
      showToast(next ? 'Subscription auto-renew resumed' : 'Subscription scheduled to cancel at period end');
      return { ...prev, autoRenew: next };
    });
  }, [showToast]);

  const updatePaymentMethod = useCallback(
    (last4: string, expiry: string) => {
      setSubscription((prev) => ({
        ...prev,
        cardLast4: last4.slice(-4) || prev.cardLast4,
        cardExpiry: expiry || prev.cardExpiry,
      }));
      showToast('Payment method updated');
    },
    [showToast],
  );

  const updateBillingDetails = useCallback(
    (patch: { billingEmail: string; companyName: string; taxId: string }) => {
      setSubscription((prev) => ({ ...prev, ...patch }));
      showToast('Billing details updated');
    },
    [showToast],
  );

  const updateUserProfile = useCallback((patch: Partial<UserProfileState>) => {
    setUserProfile((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleNotificationPref = useCallback((key: keyof NotificationPrefsState) => {
    setNotificationPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const connectShopify = useCallback(
    (domain: string) => {
      setShopifyDomain(domain);
      showToast(`Connected Shopify store: ${domain}`);
    },
    [showToast],
  );

  const disconnectShopify = useCallback(() => {
    setShopifyDomain(null);
    showToast('Disconnected Shopify store');
  }, [showToast]);

  const setLanguage = useCallback(
    (lang: string) => {
      setLanguageState(lang);
      showToast(`Workspace language set to ${lang}`);
    },
    [showToast],
  );

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const updateUgcDraft = useCallback((patch: Partial<UgcDraftState>) => {
    setUgcDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  const startGenerationJob = useCallback((job: Omit<GenerationJob, 'startedAt'>) => {
    setActiveGenerationJob({ ...job, startedAt: Date.now() });
    if (job.source === 'video') {
      setHasGeneratedVideoAds(true);
      setVideoAdsPreferredViewState('deck');
      setGeneratedVideoDeck((prev) => {
        if (prev.length === 0) return INITIAL_VIDEO_DECK_ITEMS;
        const [first, ...rest] = prev;
        return [
          {
            ...first,
            brand: job.brand,
            subtitle: job.brand,
            ratio: job.ratio,
            duration: job.duration ?? first.duration,
            prompt: job.prompt,
          },
          ...rest,
        ];
      });
    } else if (job.source === 'image') {
      setHasGeneratedImageAds(true);
      setImageAdsPreferredViewState('deck');
      setGeneratedImageDeck((prev) => {
        if (prev.length === 0) return INITIAL_IMAGE_DECK_ITEMS;
        const [first, ...rest] = prev;
        return [
          {
            ...first,
            brand: job.brand,
            subtitle: job.brand,
            ratio: job.ratio,
            prompt: job.prompt,
          },
          ...rest,
        ];
      });
    } else if (job.source === 'ugc') {
      setHasGeneratedUgcAds(true);
      setUgcAdsPreferredViewState('deck');
      setGeneratedUgcDeck((prev) => {
        if (prev.length === 0) return INITIAL_UGC_DECK_ITEMS;
        const [first, ...rest] = prev;
        const trimmedPrompt = job.prompt.trim();
        const shortQuote =
          trimmedPrompt.length > 36
            ? `“${trimmedPrompt.slice(0, 36).trimEnd()}…”`
            : trimmedPrompt
              ? `“${trimmedPrompt}”`
              : first.hookQuote;
        return [
          {
            ...first,
            brand: job.brand,
            ratio: job.ratio,
            duration: job.duration ?? first.duration,
            prompt: trimmedPrompt || first.prompt,
            hookQuote: shortQuote,
            image: job.previewImage || first.image,
          },
          ...rest,
        ];
      });
    }
  }, []);

  const setVideoAdsPreferredView = useCallback((view: VideoAdsPreferredView) => {
    setVideoAdsPreferredViewState(view);
  }, []);

  const editVideoDeckItemInStudio = useCallback(
    (item: VideoDeckAdItem) => {
      setEditingVideoDeckItem(item);
      setVideoAdsPreferredViewState('studio');
      showToast(`Loaded "${item.title}" in Studio View`);
    },
    [showToast],
  );

  const clearEditingVideoDeckItem = useCallback(() => {
    setEditingVideoDeckItem(null);
  }, []);

  const setImageAdsPreferredView = useCallback((view: ImageAdsPreferredView) => {
    setImageAdsPreferredViewState(view);
  }, []);

  const editImageDeckItemInStudio = useCallback(
    (item: ImageDeckAdItem) => {
      setEditingImageDeckItem(item);
      setImageAdsPreferredViewState('studio');
      showToast(`Loaded "${item.title}" in Studio View`);
    },
    [showToast],
  );

  const clearEditingImageDeckItem = useCallback(() => {
    setEditingImageDeckItem(null);
  }, []);

  const setUgcAdsPreferredView = useCallback((view: UgcAdsPreferredView) => {
    setUgcAdsPreferredViewState(view);
  }, []);

  const openSocialPreview = useCallback((item: SocialPreviewItem) => {
    setSocialPreviewItem(item);
  }, []);

  const openUgcSocialPreview = useCallback((item: UgcSocialPreviewItem) => {
    setUgcSocialPreviewItem(item);
  }, []);

  const savePublicShare = useCallback((record: PublicShareRecord) => {
    setPublicShares((prev) => ({
      ...prev,
      [record.id]: record,
    }));
    return record;
  }, []);

  const getPublicShareById = useCallback(
    (id: string) =>
      resolvePublicShareById(id, publicShares, {
        libraryItems,
        imageDeck: generatedImageDeck,
        videoDeck: generatedVideoDeck,
        ugcDeck: generatedUgcDeck,
      }),
    [publicShares, libraryItems, generatedImageDeck, generatedVideoDeck, generatedUgcDeck],
  );

  const openImageEditor = useCallback((seed: ImageEditorSeed) => {
    setImageEditorTarget(seed);
  }, []);

  const applyImageEditorChanges = useCallback(
    (payload: {
      adId: string;
      layers: CanvasLayer[];
      headline: string;
      brand: string;
      renderedSvgDataUrl: string;
    }) => {
      setSavedImageCanvasLayers((prev) => ({
        ...prev,
        [payload.adId]: payload.layers,
      }));
      setSocialPreviewItem((prev) => ({
        ...prev,
        id: payload.adId,
        adType: 'image',
        brand: payload.brand,
        bannerHeadline: payload.headline,
        customSvgPreview: payload.renderedSvgDataUrl,
      }));
      setGeneratedImageDeck((prev) =>
        prev.map((item) =>
          item.id === payload.adId
            ? {
                ...item,
                brand: payload.brand,
                subtitle: payload.brand,
                title: payload.headline || item.title,
              }
            : item,
        ),
      );
    },
    [],
  );

  const setThemePreference = useCallback((pref: ThemePreference) => {
    setThemePreferenceState(pref);
  }, []);

  const addSeoBlogPost = useCallback((post: SeoBlogPost) => {
    setSeoBlogPosts((prev) => [post, ...prev]);
  }, []);

  const publishSeoBlogPost = useCallback(
    (id: string) => {
      setSeoBlogPosts((prev) => {
        const target = prev.find((post) => post.id === id);
        if (target && !target.posted) {
          showToast(`Published "${target.title}"`);
        }
        return publishSeoPostById(prev, id);
      });
    },
    [showToast],
  );

  const publishAllSeoBlogPosts = useCallback(() => {
    setSeoBlogPosts((prev) => {
      const result = publishAllSeoPosts(prev);
      if (result.publishedCount > 0) {
        showToast(
          `Published ${result.publishedCount} SEO ${result.publishedCount === 1 ? 'post' : 'posts'}`,
        );
      } else {
        showToast('All SEO blog posts are already published');
      }
      return result.posts;
    });
  }, [showToast]);

  return (
    <AdCrexContext.Provider
      value={{
        libraryItems,
        toggleSaveToLibrary,
        addToLibrary,
        isSavedInLibrary,
        removeFromLibrary,
        brandKits,
        activeBrandKitId,
        setActiveBrandKitId,
        addBrandKit,
        updateBrandKit,
        products,
        addProduct,
        updateProduct,
        socialAccounts,
        toggleSocialAccount,
        trackingDefaults,
        toggleTrackingDefault,
        subscription,
        lastPurchaseOutcome,
        setBillingCycle,
        switchPlan,
        purchasePlan,
        retryFailedPlanPurchase,
        buyExtraCredits,
        toggleAutoRenew,
        updatePaymentMethod,
        updateBillingDetails,
        userProfile,
        updateUserProfile,
        notificationPrefs,
        toggleNotificationPref,
        shopifyDomain,
        connectShopify,
        disconnectShopify,
        language,
        setLanguage,
        sidebarCollapsed,
        toggleSidebarCollapsed,
        ugcDraft,
        updateUgcDraft,
        shopifyModalOpen,
        setShopifyModalOpen,
        upgradeModalOpen,
        setUpgradeModalOpen,
        legalModal,
        setLegalModal,
        videoPreview,
        setVideoPreview,
        activeGenerationJob,
        startGenerationJob,
        hasGeneratedVideoAds,
        videoAdsPreferredView,
        resolvedVideoAdsView,
        setVideoAdsPreferredView,
        generatedVideoDeck,
        editingVideoDeckItem,
        editVideoDeckItemInStudio,
        clearEditingVideoDeckItem,
        hasGeneratedImageAds,
        imageAdsPreferredView,
        resolvedImageAdsView,
        setImageAdsPreferredView,
        generatedImageDeck,
        editingImageDeckItem,
        editImageDeckItemInStudio,
        clearEditingImageDeckItem,
        hasGeneratedUgcAds,
        ugcAdsPreferredView,
        resolvedUgcAdsView,
        setUgcAdsPreferredView,
        generatedUgcDeck,
        ugcAvatarModalOpen,
        setUgcAvatarModalOpen,
        socialPreviewItem,
        openSocialPreview,
        ugcSocialPreviewItem,
        openUgcSocialPreview,
        publicShares,
        savePublicShare,
        getPublicShareById,
        imageEditorTarget,
        savedImageCanvasLayers,
        openImageEditor,
        applyImageEditorChanges,
        themePreference,
        resolvedTheme,
        systemPrefersDark,
        setThemePreference,
        seoBlogPosts,
        addSeoBlogPost,
        publishSeoBlogPost,
        publishAllSeoBlogPosts,
        toast,
        showToast,
        loadingTasks,
        startGlobalLoading,
        stopGlobalLoading,
        trackAsyncLoading,
      }}
    >
      {children}
    </AdCrexContext.Provider>
  );
}

export function useAdCrexStore() {
  const ctx = useContext(AdCrexContext);
  if (!ctx) {
    throw new Error('useAdCrexStore must be used inside AdCrexProvider');
  }
  return ctx;
}

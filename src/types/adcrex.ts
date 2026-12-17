import type {
  BrandKit,
  ImageDeckAdItem,
  NotificationPrefsState,
  ProductItem,
  SocialAccountItem,
  SubscriptionState,
  UgcDeckAdItem,
  UserProfileState,
  VideoDeckAdItem,
} from '../assets/catalog';
import type { CanvasLayer, ImageEditorSeed } from '../lib/svgCanvasEditor';
import type { SeoBlogPost } from './seoBlog';

export type {
  BrandKit,
  CanvasLayer,
  ImageDeckAdItem,
  ImageEditorSeed,
  NotificationPrefsState,
  ProductItem,
  SocialAccountItem,
  SubscriptionState,
  UgcDeckAdItem,
  UserProfileState,
  VideoDeckAdItem,
};

export type InvoiceRecord = SubscriptionState['invoices'][number];

export interface LibraryItem {
  id: string;
  type: 'ugc' | 'image' | 'video';
  title: string;
  brand: string;
  channel?: string;
  ratio: string;
  badgeLabel?: string;
  status?: 'Ready' | 'Exported';
  ageLabel?: string;
  duration?: string;
  image: string;
  promptOrScript?: string;
  createdAt: string;
}

export interface DialogFilterableAvatar {
  id: string;
  label: string;
  dialogCategory: string;
  dialogSubtitle: string;
}

export type GenerationSource = 'image' | 'video' | 'ugc';
export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export type VideoAdsPreferredView = 'auto' | 'studio' | 'deck';
export type ImageAdsPreferredView = 'auto' | 'studio' | 'deck';
export type UgcAdsPreferredView = 'auto' | 'studio' | 'deck';

export type UgcPreviewPlatform = 'tiktok' | 'instagram' | 'youtube';
export type UgcPublishStatus = 'idle' | 'posting' | 'posted';

export type UpgradePlanId = 'starter' | 'growth' | 'agency';
export type UpgradeBillingCycle = 'monthly' | 'annual';

export interface UpgradeDialogPlan {
  id: UpgradePlanId;
  name: string;
  rank: number;
  monthlyPrice: number;
  annualPrice: number;
  badgeText: string;
  badgeTone: 'blue' | 'neutral' | 'mint';
  description: string;
  features: readonly string[];
  emphasizeFeatures?: boolean;
}

export interface PlanPurchaseOutcome {
  status: 'success' | 'failed';
  planId: UpgradePlanId;
  planName: string;
  previousPlanName: string;
  billingCycle: UpgradeBillingCycle;
  amountFormatted: string;
  creditsUnlocked: number;
  invoiceId: string;
  cardBrand: string;
  cardLast4: string;
  paidOrAttemptedAt: string;
  nextRenewalDate: string;
  autoRenew: boolean;
  companyName: string;
  billingEmail: string;
  declineCode?: string;
  declineTitle?: string;
  declineDetail?: string;
}

export interface UgcDraftState {
  actorId: string;
  script: string;
  inputMode: 'text' | 'audio';
  audioFileName: string | null;
  ratio: '9:16' | '16:9' | '1:1';
  brandKit: string;
  voice: string;
  captionsOn: boolean;
}

export interface VideoPreviewTarget {
  id: string;
  title: string;
  brand: string;
  image: string;
  ratio: string;
  duration: string;
  captionPreview: string;
}

export interface TrackingDefaultsState {
  autoTagUtms: boolean;
  syncRoasMetrics: boolean;
  sparkAdCodes: boolean;
}

export interface GenerationJob {
  source: GenerationSource;
  brand: string;
  ratio: string;
  duration?: string;
  modelOrVoice: string;
  modeLabel: string;
  prompt: string;
  previewImage: string;
  variations: readonly [string, string, string, string];
  startedAt: number;
}

export interface SocialPreviewItem {
  id: string;
  adType: 'image' | 'video';
  title: string;
  brand: string;
  image: string;
  ratio: string;
  duration?: string;
  primaryCopy: string;
  bannerHeadline: string;
  customSvgPreview?: string;
  returnTo: '/ai-image-ads' | '/ai-video-ads' | '/ugc-ads';
}

export interface UgcSocialPreviewItem {
  id: string;
  title: string;
  brand: string;
  actorName: string;
  image: string;
  ratio: string;
  duration: string;
  hookQuote: string;
  prompt: string;
  voiceStyle: string;
  returnTo: '/ugc-ads' | '/library';
}

export interface PublicShareRecord {
  id: string;
  sourceId: string;
  adType: 'image' | 'video' | 'ugc';
  brand: string;
  sharedBy: string;
  campaignTitle: string;
  creativeTitle: string;
  description: string;
  image: string;
  customSvgPreview?: string;
  ratio: string;
  duration?: string;
  headline: string;
  primaryText: string;
  callToAction: string;
  placements: string;
  updatedAt: string;
}

export interface AdCrexContextValue {
  libraryItems: LibraryItem[];
  toggleSaveToLibrary: (item: LibraryItem) => boolean;
  addToLibrary: (item: LibraryItem) => void;
  isSavedInLibrary: (id: string) => boolean;
  removeFromLibrary: (id: string) => void;

  brandKits: BrandKit[];
  activeBrandKitId: string;
  setActiveBrandKitId: (id: string) => void;
  addBrandKit: (kit: Omit<BrandKit, 'id'>) => BrandKit;
  updateBrandKit: (id: string, patch: Partial<BrandKit>) => void;

  products: ProductItem[];
  addProduct: (product: Omit<ProductItem, 'id' | 'adsGenerated'>) => void;
  updateProduct: (id: string, patch: Partial<ProductItem>) => void;

  socialAccounts: SocialAccountItem[];
  toggleSocialAccount: (id: string) => void;
  trackingDefaults: TrackingDefaultsState;
  toggleTrackingDefault: (key: keyof TrackingDefaultsState) => void;

  subscription: SubscriptionState;
  lastPurchaseOutcome: PlanPurchaseOutcome | null;
  setBillingCycle: (cycle: 'monthly' | 'annual') => void;
  switchPlan: (planId: 'starter' | 'growth' | 'agency') => void;
  purchasePlan: (
    planId: UpgradePlanId,
    billingCycle?: UpgradeBillingCycle,
  ) => 'success' | 'failed';
  retryFailedPlanPurchase: () => 'success' | 'failed';
  buyExtraCredits: (amount: number, priceLabel: string) => void;
  toggleAutoRenew: () => void;
  updatePaymentMethod: (last4: string, expiry: string) => void;
  updateBillingDetails: (patch: {
    billingEmail: string;
    companyName: string;
    taxId: string;
  }) => void;

  userProfile: UserProfileState;
  updateUserProfile: (patch: Partial<UserProfileState>) => void;
  notificationPrefs: NotificationPrefsState;
  toggleNotificationPref: (key: keyof NotificationPrefsState) => void;

  shopifyDomain: string | null;
  connectShopify: (domain: string) => void;
  disconnectShopify: () => void;

  language: string;
  setLanguage: (lang: string) => void;

  sidebarCollapsed: boolean;
  toggleSidebarCollapsed: () => void;

  ugcDraft: UgcDraftState;
  updateUgcDraft: (patch: Partial<UgcDraftState>) => void;

  shopifyModalOpen: boolean;
  setShopifyModalOpen: (open: boolean) => void;

  upgradeModalOpen: boolean;
  setUpgradeModalOpen: (open: boolean) => void;

  legalModal: 'privacy' | 'terms' | null;
  setLegalModal: (type: 'privacy' | 'terms' | null) => void;

  videoPreview: VideoPreviewTarget | null;
  setVideoPreview: (target: VideoPreviewTarget | null) => void;

  activeGenerationJob: GenerationJob;
  startGenerationJob: (job: Omit<GenerationJob, 'startedAt'>) => void;

  hasGeneratedVideoAds: boolean;
  videoAdsPreferredView: VideoAdsPreferredView;
  resolvedVideoAdsView: 'studio' | 'deck';
  setVideoAdsPreferredView: (view: VideoAdsPreferredView) => void;
  generatedVideoDeck: VideoDeckAdItem[];
  editingVideoDeckItem: VideoDeckAdItem | null;
  editVideoDeckItemInStudio: (item: VideoDeckAdItem) => void;
  clearEditingVideoDeckItem: () => void;

  hasGeneratedImageAds: boolean;
  imageAdsPreferredView: ImageAdsPreferredView;
  resolvedImageAdsView: 'studio' | 'deck';
  setImageAdsPreferredView: (view: ImageAdsPreferredView) => void;
  generatedImageDeck: ImageDeckAdItem[];
  editingImageDeckItem: ImageDeckAdItem | null;
  editImageDeckItemInStudio: (item: ImageDeckAdItem) => void;
  clearEditingImageDeckItem: () => void;

  hasGeneratedUgcAds: boolean;
  ugcAdsPreferredView: UgcAdsPreferredView;
  resolvedUgcAdsView: 'studio' | 'deck';
  setUgcAdsPreferredView: (view: UgcAdsPreferredView) => void;
  generatedUgcDeck: UgcDeckAdItem[];
  ugcAvatarModalOpen: boolean;
  setUgcAvatarModalOpen: (open: boolean) => void;

  socialPreviewItem: SocialPreviewItem;
  openSocialPreview: (item: SocialPreviewItem) => void;

  ugcSocialPreviewItem: UgcSocialPreviewItem;
  openUgcSocialPreview: (item: UgcSocialPreviewItem) => void;

  publicShares: Record<string, PublicShareRecord>;
  savePublicShare: (record: PublicShareRecord) => PublicShareRecord;
  getPublicShareById: (id: string) => PublicShareRecord | null;

  imageEditorTarget: ImageEditorSeed;
  savedImageCanvasLayers: Record<string, CanvasLayer[]>;
  openImageEditor: (seed: ImageEditorSeed) => void;
  applyImageEditorChanges: (payload: {
    adId: string;
    layers: CanvasLayer[];
    headline: string;
    brand: string;
    renderedSvgDataUrl: string;
  }) => void;

  themePreference: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  systemPrefersDark: boolean;
  setThemePreference: (pref: ThemePreference) => void;

  seoBlogPosts: SeoBlogPost[];
  addSeoBlogPost: (post: SeoBlogPost) => void;
  publishSeoBlogPost: (id: string) => void;
  publishAllSeoBlogPosts: () => void;

  toast: string | null;
  showToast: (message: string) => void;

  loadingTasks: readonly import('../utils').GlobalLoadingTask[];
  startGlobalLoading: (options?: {
    id?: string;
    label?: string;
    mode?: import('../utils').GlobalLoadingMode;
  }) => string;
  stopGlobalLoading: (id: string) => void;
  trackAsyncLoading: <T>(
    task: () => Promise<T>,
    options?: {
      id?: string;
      label?: string;
      mode?: import('../utils').GlobalLoadingMode;
    },
  ) => Promise<T>;
}

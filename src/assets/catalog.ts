import { MEDIA_URLS } from './mediaUrls';
import type { LibraryItem } from '../lib/adStudio';

export interface AvatarActor {
  id: string;
  name: string;
  role: string;
  label: string;
  tone: string;
  language: string;
  category: 'Lifestyle' | 'Tech' | 'Beauty' | 'Fitness' | 'Commuter';
  dialogCategory: 'Lifestyle' | 'Tech & SaaS' | 'Skincare' | 'Fitness';
  dialogSubtitle: string;
  image: string;
  voice: string;
  featuredQuickPick?: boolean;
  inDialogShowcase?: boolean;
}

export interface UgcTemplateItem {
  id: string;
  brand: string;
  title: string;
  alt: string;
  image: string;
  duration: string;
  ratio: '9:16' | '16:9' | '1:1';
  hook: string;
  actorId: string;
}

export interface ImageVariationItem {
  id: string;
  title: string;
  alt: string;
  image: string;
  ratio: string;
  brand: string;
}

export interface VideoDraftItem {
  id: string;
  title: string;
  alt: string;
  image: string;
  ratio: string;
  duration: string;
  brand: string;
  captionPreview: string;
}

export interface BrandKit {
  id: string;
  name: string;
  domain: string;
  industry: string;
  adCount: number;
  image: string;
  primaryColor: string;
  secondaryColor: string;
  badgeTint: string;
  canvasColor: string;
  font: string;
  tagline: string;
  voiceTone: string;
  guidelines: string;
  previewHeadline: string;
  previewBody: string;
  productCount: number;
}

export interface ProductItem {
  id: string;
  name: string;
  brand: string;
  price: string;
  category: 'Mobility' | 'Beverage' | 'Skincare' | 'Apparel';
  source: 'Shopify' | 'URL Import';
  inStock: boolean;
  description: string;
  image: string;
  url: string;
  adsGenerated: number;
}

export interface TrackedCompetitor {
  id: string;
  name: string;
  activeAds: number;
  avgDays: number;
  tag: 'UGC' | 'Video' | 'Static';
  badgeTone: 'yellow' | 'blue' | 'pink';
  image: string;
}

export interface CompetitorAd {
  id: string;
  competitor: string;
  platform: 'Meta' | 'TikTok' | 'YouTube';
  formatLabel: string;
  title: string;
  daysActive: number;
  hook: string;
  image: string;
  ratio: string;
}

export interface SocialAccountItem {
  id: string;
  name: string;
  handleOrSummary: string;
  channelSpec: string;
  connected: boolean;
  iconBg: 'blue' | 'yellow' | 'mint' | 'pink';
  iconKey: 'meta' | 'tiktok' | 'youtube' | 'instagram' | 'linkedin' | 'pinterest';
}

export interface InvoiceRecord {
  id: string;
  date: string;
  description: string;
  amount: string;
  status: 'Paid' | 'Pending';
}

export interface PricingTier {
  id: 'starter' | 'growth' | 'agency';
  name: string;
  subtitle: string;
  monthlyPrice: number;
  annualPrice: number;
  credits: number;
  creditsBadge: string;
  features: string[];
  highlighted?: boolean;
}

export interface UserProfileState {
  fullName: string;
  email: string;
  company: string;
  role: string;
  defaultLanguage: string;
  timezone: string;
  avatar: string;
}

export interface NotificationPrefsState {
  renderComplete: boolean;
  weeklyDigest: boolean;
  competitorRadar: boolean;
}

export interface SubscriptionState {
  planId: 'starter' | 'growth' | 'agency';
  planName: string;
  billingCycle: 'monthly' | 'annual';
  monthlyPrice: number;
  creditsRemaining: number;
  creditsTotal: number;
  nextBillingDate: string;
  autoRenew: boolean;
  cardBrand: string;
  cardLast4: string;
  cardExpiry: string;
  billingEmail: string;
  companyName: string;
  taxId: string;
  invoices: InvoiceRecord[];
}

export const AVATAR_CATALOG: AvatarActor[] = [
  {
    id: 'hanna',
    name: 'Hanna',
    role: 'Lifestyle Host',
    label: 'Hanna · Lifestyle Host',
    tone: 'Warm & conversational',
    language: 'English (US)',
    category: 'Lifestyle',
    dialogCategory: 'Lifestyle',
    dialogSubtitle: 'Warm · Home kitchen',
    image: MEDIA_URLS.IMG_3,
    voice: 'Hanna · Warm',
    featuredQuickPick: true,
    inDialogShowcase: true,
  },
  {
    id: 'marcus',
    name: 'Marcus',
    role: 'Tech Reviewer',
    label: 'Marcus · Tech Reviewer',
    tone: 'Crisp & energetic',
    language: 'English (US)',
    category: 'Tech',
    dialogCategory: 'Tech & SaaS',
    dialogSubtitle: 'Crisp · Desk studio',
    image: MEDIA_URLS.IMG_5,
    voice: 'Marcus · Crisp',
    featuredQuickPick: true,
    inDialogShowcase: true,
  },
  {
    id: 'priya',
    name: 'Priya',
    role: 'Skincare Founder',
    label: 'Priya · Skincare Founder',
    tone: 'Friendly & trustworthy',
    language: 'English (UK)',
    category: 'Beauty',
    dialogCategory: 'Skincare',
    dialogSubtitle: 'Natural · Morning light',
    image: MEDIA_URLS.IMG_6,
    voice: 'Priya · Friendly',
    featuredQuickPick: true,
    inDialogShowcase: true,
  },
  {
    id: 'lukas',
    name: 'Lukas',
    role: 'Street Commuter',
    label: 'Lukas · Street Commuter',
    tone: 'Direct & authentic',
    language: 'English (EU)',
    category: 'Commuter',
    dialogCategory: 'Fitness',
    dialogSubtitle: 'Energetic · Outdoor',
    image: MEDIA_URLS.IMG_4,
    voice: 'Marcus · Crisp',
    featuredQuickPick: true,
    inDialogShowcase: true,
  },
  {
    id: 'nia',
    name: 'Nia',
    role: 'Creative Lead',
    label: 'Nia · Creative Lead',
    tone: 'Editorial & confident',
    language: 'English (US)',
    category: 'Lifestyle',
    dialogCategory: 'Lifestyle',
    dialogSubtitle: 'Direct · Sofa vlog',
    image: MEDIA_URLS.IMG_7,
    voice: 'Hanna · Warm',
    inDialogShowcase: true,
  },
  {
    id: 'kenji',
    name: 'Kenji',
    role: 'Editorial Host',
    label: 'Kenji · Editorial Host',
    tone: 'Calm & studio polished',
    language: 'English (US)',
    category: 'Beauty',
    dialogCategory: 'Skincare',
    dialogSubtitle: 'Calm · Studio light',
    image: MEDIA_URLS.IMG_1,
    voice: 'Marcus · Crisp',
    inDialogShowcase: true,
  },
  {
    id: 'devon',
    name: 'Devon',
    role: 'Product Demo',
    label: 'Devon · Product Demo',
    tone: 'Clear & persuasive',
    language: 'English (US)',
    category: 'Tech',
    dialogCategory: 'Tech & SaaS',
    dialogSubtitle: 'Clear · Podcast mic',
    image: MEDIA_URLS.IMG_8,
    voice: 'Marcus · Crisp',
    inDialogShowcase: true,
  },
  {
    id: 'maya',
    name: 'Maya',
    role: 'Wellness Coach',
    label: 'Maya · Wellness Coach',
    tone: 'Relatable & upbeat',
    language: 'English (US)',
    category: 'Fitness',
    dialogCategory: 'Fitness',
    dialogSubtitle: 'Upbeat · Studio gym',
    image: MEDIA_URLS.IMG_10,
    voice: 'Hanna · Warm',
    inDialogShowcase: true,
  },
  {
    id: 'mia',
    name: 'Mia',
    role: 'Morning Routine Creator',
    label: 'Mia · Morning Routine Creator',
    tone: 'Bright & upbeat',
    language: 'English (US)',
    category: 'Lifestyle',
    dialogCategory: 'Lifestyle',
    dialogSubtitle: 'Bright · Morning counter',
    image: MEDIA_URLS.IMG_0,
    voice: 'Hanna · Warm',
  },
  {
    id: 'chloe',
    name: 'Chloe',
    role: 'Wellness Storyteller',
    label: 'Chloe · Wellness Storyteller',
    tone: 'Calm & reassuring',
    language: 'English (AU)',
    category: 'Beauty',
    dialogCategory: 'Skincare',
    dialogSubtitle: 'Soft · Natural window',
    image: MEDIA_URLS.IMG_2,
    voice: 'Priya · Friendly',
  },
  {
    id: 'zara',
    name: 'Zara',
    role: 'Beauty Editor',
    label: 'Zara · Beauty Editor',
    tone: 'Polished & honest',
    language: 'English (UK)',
    category: 'Beauty',
    dialogCategory: 'Skincare',
    dialogSubtitle: 'Honest · Vanity set',
    image: MEDIA_URLS.IMG_9,
    voice: 'Priya · Friendly',
  },
];

export const DIALOG_AVATAR_SHOWCASE = AVATAR_CATALOG.filter((actor) => actor.inDialogShowcase);

// Exact 11 avatars shown in the Dashboard Avatar Library mosaic (before the "+1500 more" tile)
export const DASHBOARD_AVATAR_GRID = [
  { name: 'Mia', alt: 'AI Avatar Mia', image: MEDIA_URLS.IMG_0, actorId: 'mia' },
  { name: 'Kenji', alt: 'AI Avatar Kenji', image: MEDIA_URLS.IMG_1, actorId: 'kenji' },
  { name: 'Chloe', alt: 'AI Avatar Chloe', image: MEDIA_URLS.IMG_2, actorId: 'chloe' },
  { name: 'Hanna', alt: 'AI Avatar Hanna', image: MEDIA_URLS.IMG_3, actorId: 'hanna' },
  { name: 'Lukas', alt: 'AI Avatar Lukas', image: MEDIA_URLS.IMG_4, actorId: 'lukas' },
  { name: 'Marcus', alt: 'AI Avatar Marcus', image: MEDIA_URLS.IMG_5, actorId: 'marcus' },
  { name: 'Priya', alt: 'AI Avatar Priya', image: MEDIA_URLS.IMG_6, actorId: 'priya' },
  { name: 'Nia', alt: 'AI Avatar Nia', image: MEDIA_URLS.IMG_7, actorId: 'nia' },
  { name: 'Devon', alt: 'AI Avatar Devon', image: MEDIA_URLS.IMG_8, actorId: 'devon' },
  { name: 'Zara', alt: 'AI Avatar Zara', image: MEDIA_URLS.IMG_9, actorId: 'zara' },
  { name: 'Maya', alt: 'AI Avatar Maya', image: MEDIA_URLS.IMG_10, actorId: 'maya' },
] as const;

export const CUSTOM_AVATAR_PREVIEW = {
  source: MEDIA_URLS.IMG_3,
  result: MEDIA_URLS.IMG_6,
};

export const RECENT_UGC_TEMPLATES: UgcTemplateItem[] = [
  {
    id: 'tpl-dewy',
    brand: 'Dewy Lab',
    title: '7-day Vitamin C glow hook',
    alt: 'UGC skincare hook template',
    image: MEDIA_URLS.IMG_11,
    duration: '15s',
    ratio: '9:16',
    hook: 'My dermatologist told me to stop layering 5 serums. One drop of 15% Vitamin C gave me this morning glow in 7 days.',
    actorId: 'priya',
  },
  {
    id: 'tpl-crumb',
    brand: 'crumb&co',
    title: 'Cafe vs home pour hook',
    alt: 'UGC coffee pour template',
    image: MEDIA_URLS.IMG_13,
    duration: '15s',
    ratio: '9:16',
    hook: 'Stop scrolling if you spend $6 every morning on iced oat lattes. Here is how I pour the same creamy café cup at home for 95 cents.',
    actorId: 'hanna',
  },
  {
    id: 'tpl-velo',
    brand: 'Velo Nord',
    title: '24-lb commuter fold demo',
    alt: 'UGC commuter bike template',
    image: MEDIA_URLS.IMG_14,
    duration: '15s',
    ratio: '9:16',
    hook: 'I ditched my morning subway transfer for a 24-pound e-bike that folds in three seconds. Forty-eight miles on one charge—and zero sweat.',
    actorId: 'lukas',
  },
  {
    id: 'tpl-fizzwell',
    brand: 'Fizzwell',
    title: 'Zero-sugar botanical spritz',
    alt: 'UGC spritz drink template',
    image: MEDIA_URLS.IMG_15,
    duration: '15s',
    ratio: '9:16',
    hook: 'Swapped my 3 PM energy crash for cold-pressed yuzu and botanicals—crisp fizz, zero sugar, and zero jitters.',
    actorId: 'maya',
  },
  {
    id: 'tpl-kindred',
    brand: 'Kindred',
    title: 'All-day linen travel set',
    alt: 'UGC apparel lookbook template',
    image: MEDIA_URLS.IMG_16,
    duration: '15s',
    ratio: '9:16',
    hook: 'Wore this wrinkle-free linen set on a 6-hour flight straight to dinner. Still looks freshly pressed.',
    actorId: 'nia',
  },
];

export const DASHBOARD_STATIC_EXAMPLES = [
  { id: 'ex-1', alt: 'Static ad example 1', image: MEDIA_URLS.IMG_17 },
  { id: 'ex-2', alt: 'Static ad example 2', image: MEDIA_URLS.IMG_18 },
  { id: 'ex-3', alt: 'Static ad example 3', image: MEDIA_URLS.IMG_19 },
  { id: 'ex-4', alt: 'Static ad example 4', image: MEDIA_URLS.IMG_20 },
  { id: 'ex-5', alt: 'Static ad example 5', image: MEDIA_URLS.IMG_12 },
] as const;

export const IMAGE_PROMPT_STARTERS = [
  {
    label: 'Sunlit commuter hero',
    sample:
      'Clean studio lifestyle photo of Velo Nord 24-lb commuter e-bike parked outside a sunlit cafe, bold headline space at top, warm editorial lighting.',
  },
  {
    label: 'Price comparison split',
    sample:
      'Side-by-side iced oat latte comparison: $6.50 cafe cup vs $0.95 home pour, warm cream background, crisp product typography.',
  },
  {
    label: 'Travertine skincare flatlay',
    sample:
      'Minimalist 15% Vitamin C serum bottle on travertine stone with soft morning window shadows and 7-day glow badge.',
  },
] as const;

export const VIDEO_PROMPT_STARTERS = [
  {
    label: '15s Hook + Demo Reel',
    sample:
      '15s vertical TikTok & Reels ad: Open on a 24-lb Velo Nord commuter e-bike gliding past morning traffic, cut to quick 1-hand fold onto a train, end with bold 48-mile range callout and warm editorial captions.',
  },
  {
    label: 'UGC Unboxing Cut',
    sample:
      'UGC creator unboxing crumb&co sourdough cookie tin on a sunlit kitchen counter, crisp ASMR crunch beat, 3-second texture macro, and free shipping endcard.',
  },
  {
    label: 'Before / After Split',
    sample:
      'Split-screen before and after morning routine with Dewy Lab 15% Vitamin C serum, fast 2-beat transition on natural window light, dermatologist-tested badge.',
  },
] as const;

export const INITIAL_IMAGE_VARIATIONS: ImageVariationItem[] = [
  {
    id: 'img-var-1',
    title: 'Hero lifestyle cut',
    alt: 'Variation 1 — Sunlit commuter hero',
    image: MEDIA_URLS.IMG_17,
    ratio: '1:1',
    brand: 'Velo Nord',
  },
  {
    id: 'img-var-2',
    title: 'Social proof angle',
    alt: 'Variation 2 — Cafe comparison',
    image: MEDIA_URLS.IMG_18,
    ratio: '1:1',
    brand: 'Velo Nord',
  },
  {
    id: 'img-var-3',
    title: 'Close-up benefit',
    alt: 'Variation 3 — Close-up glow',
    image: MEDIA_URLS.IMG_12,
    ratio: '1:1',
    brand: 'Velo Nord',
  },
  {
    id: 'img-var-4',
    title: 'Offer callout card',
    alt: 'Variation 4 — Offer badge layout',
    image: MEDIA_URLS.IMG_20,
    ratio: '1:1',
    brand: 'Velo Nord',
  },
];

export const INITIAL_VIDEO_DRAFTS: VideoDraftItem[] = [
  {
    id: 'vid-draft-1',
    title: 'Hook: Morning commute',
    alt: 'Draft 1 — Morning commute hook',
    image: MEDIA_URLS.IMG_14,
    ratio: '9:16',
    duration: '15s',
    brand: 'Velo Nord',
    captionPreview: '24-lb folding e-bike glides past gridlock.',
  },
  {
    id: 'vid-draft-2',
    title: '1-hand fold demo',
    alt: 'Draft 2 — 1-hand train fold demo',
    image: MEDIA_URLS.IMG_TRAIN_FOLD,
    ratio: '9:16',
    duration: '15s',
    brand: 'Velo Nord',
    captionPreview: 'Folds in 3 seconds flat for train transfers.',
  },
  {
    id: 'vid-draft-3',
    title: 'Creator POV ride',
    alt: 'Draft 3 — Creator POV ride',
    image: MEDIA_URLS.IMG_POV_RIDE,
    ratio: '9:16',
    duration: '15s',
    brand: 'Velo Nord',
    captionPreview: 'Zero sweat, 48 miles on a single charge.',
  },
  {
    id: 'vid-draft-4',
    title: 'Offer CTA endcard',
    alt: 'Draft 4 — 48-mile offer endcard',
    image: MEDIA_URLS.IMG_4,
    ratio: '9:16',
    duration: '15s',
    brand: 'Velo Nord',
    captionPreview: 'Try Velo Nord risk-free for 30 days.',
  },
];

export interface VideoDeckAdItem {
  id: string;
  title: string;
  subtitle: string;
  alt: string;
  image: string;
  brand: string;
  ratio: string;
  duration: string;
  resolution: string;
  prompt: string;
  defaultUnmuted?: boolean;
}

export const INITIAL_VIDEO_DECK_ITEMS: VideoDeckAdItem[] = [
  {
    id: 'deck-vid-1',
    title: 'Commuter E-Bike · Velo Nord',
    subtitle: 'Velo Nord',
    alt: 'AI Video Ad 1 — Commuter E-Bike Commercial',
    image: MEDIA_URLS.IMG_14,
    brand: 'Velo Nord',
    ratio: '1:1',
    duration: '15s',
    resolution: '1080p',
    prompt: '15s Velo Nord commuter e-bike launch reel with brand colors and bold offer CTA',
  },
  {
    id: 'deck-vid-2',
    title: '1-Hand Train Fold · Studio FX',
    subtitle: 'Studio FX',
    alt: 'AI Video Ad 2 — 1-Hand Train Fold Commercial',
    image: MEDIA_URLS.IMG_TRAIN_FOLD,
    brand: 'Velo Nord',
    ratio: '16:9',
    duration: '6s',
    resolution: '1080p',
    prompt: '6s quick-fold commuter bike demo stepping onto morning train with bold captions',
  },
  {
    id: 'deck-vid-3',
    title: 'Botanical Serum · Macro Reel',
    subtitle: 'Dewy Lab',
    alt: 'AI Video Ad 3 — Botanical Serum Macro Reel',
    image: MEDIA_URLS.IMG_11,
    brand: 'Dewy Lab',
    ratio: '9:16',
    duration: '15s',
    resolution: '1080p',
    prompt: '15s Dewy Lab 15% Vitamin C serum macro glow reel in warm natural window light',
    defaultUnmuted: true,
  },
  {
    id: 'deck-vid-4',
    title: 'Creator POV Ride · Volumetric',
    subtitle: 'Velo Nord',
    alt: 'AI Video Ad 4 — Creator POV Ride Reveal',
    image: MEDIA_URLS.IMG_POV_RIDE,
    brand: 'Velo Nord',
    ratio: '9:16',
    duration: '15s',
    resolution: '1080p',
    prompt: '15s first-person morning commute POV gliding past city traffic with 48-mile callout',
  },
  {
    id: 'deck-vid-5',
    title: 'Morning Espresso · Slow-Mo',
    subtitle: 'crumb&co',
    alt: 'AI Video Ad 5 — Morning Espresso Slow-Mo',
    image: MEDIA_URLS.IMG_13,
    brand: 'crumb&co',
    ratio: '16:9',
    duration: '6s',
    resolution: '1080p',
    prompt: '6s slow-motion iced oat latte pour at home for 95 cents vs $6 cafe cup',
  },
  {
    id: 'deck-vid-6',
    title: 'Citrus Fizz · High-Speed Splash',
    subtitle: 'Fizzwell',
    alt: 'AI Video Ad 6 — Citrus Fizz High-Speed Splash',
    image: MEDIA_URLS.IMG_15,
    brand: 'Fizzwell',
    ratio: '9:16',
    duration: '15s',
    resolution: '1080p',
    prompt: '15s high-speed sparkling yuzu botanical splash with zero-sugar endcard CTA',
    defaultUnmuted: true,
  },
];

export interface ImageDeckAdItem {
  id: string;
  title: string;
  subtitle: string;
  alt: string;
  image: string;
  brand: string;
  ratio: string;
  model: string;
  prompt: string;
}

export const INITIAL_IMAGE_DECK_ITEMS: ImageDeckAdItem[] = [
  {
    id: 'deck-img-1',
    title: 'Sunlit Commuter Hero · Velo Nord',
    subtitle: 'Velo Nord',
    alt: 'AI Image Ad 1 — Sunlit Commuter Hero',
    image: MEDIA_URLS.IMG_17,
    brand: 'Velo Nord',
    ratio: '1:1',
    model: 'Gemini',
    prompt:
      'Clean studio lifestyle photo of Velo Nord 24-lb commuter e-bike parked outside a sunlit cafe, bold headline space at top, warm editorial lighting.',
  },
  {
    id: 'deck-img-2',
    title: 'Cafe vs Home Pour · crumb&co',
    subtitle: 'crumb&co',
    alt: 'AI Image Ad 2 — Cafe vs Home Pour Comparison',
    image: MEDIA_URLS.IMG_18,
    brand: 'crumb&co',
    ratio: '4:5',
    model: 'Gemini Pro',
    prompt:
      'Side-by-side iced oat latte comparison: $6.50 cafe cup vs $0.95 home pour, warm cream background, crisp product typography.',
  },
  {
    id: 'deck-img-3',
    title: 'Travertine Glow Flatlay · Dewy Lab',
    subtitle: 'Dewy Lab',
    alt: 'AI Image Ad 3 — Travertine Skincare Flatlay',
    image: MEDIA_URLS.IMG_12,
    brand: 'Dewy Lab',
    ratio: '1:1',
    model: 'Gemini Pro',
    prompt:
      'Minimalist 15% Vitamin C serum bottle on travertine stone with soft morning window shadows and 7-day glow badge.',
  },
  {
    id: 'deck-img-4',
    title: 'Offer Callout Card · Velo Nord',
    subtitle: 'Velo Nord',
    alt: 'AI Image Ad 4 — Offer Callout Card',
    image: MEDIA_URLS.IMG_20,
    brand: 'Velo Nord',
    ratio: '1:1',
    model: 'Gemini',
    prompt:
      'Editorial product showcase with clean safe-zone headline space, 48-mile range highlight and 14-day test ride offer badge.',
  },
  {
    id: 'deck-img-5',
    title: 'Barrier Serum Texture · Dewy Lab',
    subtitle: 'Dewy Lab',
    alt: 'AI Image Ad 5 — Barrier Serum Texture Macro',
    image: MEDIA_URLS.IMG_19,
    brand: 'Dewy Lab',
    ratio: '4:5',
    model: 'Gemini Pro',
    prompt:
      'Dermatologist-tested barrier cream macro studio shot on warm ceramic tray with soft diffused daylight and benefit callouts.',
  },
  {
    id: 'deck-img-6',
    title: 'Pastel Crew Lookbook · Kindred',
    subtitle: 'Kindred',
    alt: 'AI Image Ad 6 — Pastel Crew Lookbook Pin',
    image: MEDIA_URLS.IMG_16,
    brand: 'Kindred',
    ratio: '2:3',
    model: 'Gemini',
    prompt:
      'Warm sunlit editorial lookbook of organic ribbed crew socks arranged on travertine stone with crisp retail price callout.',
  },
];

export interface UgcDeckAdItem {
  id: string;
  actorId: string;
  actorName: string;
  hookQuote: string;
  title: string;
  alt: string;
  image: string;
  brand: string;
  ratio: string;
  duration: string;
  voiceStyle: string;
  captionStyle: string;
  prompt: string;
  defaultUnmuted?: boolean;
}

export const INITIAL_UGC_DECK_ITEMS: UgcDeckAdItem[] = [
  {
    id: 'deck-ugc-1',
    actorId: 'hanna',
    actorName: 'Hanna',
    hookQuote: '“Stop scrolling if you commute daily…”',
    title: 'Hanna · Commuter Hook',
    alt: 'UGC Creator Ad 1 — Hanna lifestyle talking head',
    image: MEDIA_URLS.IMG_3,
    brand: 'Velo Nord',
    ratio: '9:16',
    duration: '15s',
    voiceStyle: 'Natural US',
    captionStyle: 'Bold Pop',
    prompt:
      'Hey! Stop scrolling if you still carry a heavy bike—watch this 24-lb Velo Nord fold in 1 second.',
    defaultUnmuted: true,
  },
  {
    id: 'deck-ugc-2',
    actorId: 'marcus',
    actorName: 'Marcus',
    hookQuote: '“Watch this fold in 1 second flat…”',
    title: 'Marcus · Desk Tech Review',
    alt: 'UGC Creator Ad 2 — Marcus tech review talking head',
    image: MEDIA_URLS.IMG_5,
    brand: 'Velo Nord',
    ratio: '1:1',
    duration: '15s',
    voiceStyle: 'Energetic UK',
    captionStyle: 'Bold Pop',
    prompt:
      'I tested five folding e-bikes this month—only Velo Nord weighs 24 pounds and clears 48 miles on one charge.',
  },
  {
    id: 'deck-ugc-3',
    actorId: 'priya',
    actorName: 'Priya',
    hookQuote: '“My dermatologist swapped 5 serums…”',
    title: 'Priya · Morning Glow Hook',
    alt: 'UGC Creator Ad 3 — Priya morning skincare routine',
    image: MEDIA_URLS.IMG_6,
    brand: 'Dewy Lab',
    ratio: '9:16',
    duration: '15s',
    voiceStyle: 'Warm Creator',
    captionStyle: 'Editorial',
    prompt:
      'My dermatologist told me to stop layering 5 serums. One drop of 15% Vitamin C gave me this morning glow in 7 days.',
    defaultUnmuted: true,
  },
  {
    id: 'deck-ugc-4',
    actorId: 'lukas',
    actorName: 'Lukas',
    hookQuote: '“Zero sweat on a 48-mile ride…”',
    title: 'Lukas · Street Commuter POV',
    alt: 'UGC Creator Ad 4 — Lukas outdoor street commuter',
    image: MEDIA_URLS.IMG_4,
    brand: 'Velo Nord',
    ratio: '9:16',
    duration: '15s',
    voiceStyle: 'Natural US',
    captionStyle: 'Minimal',
    prompt:
      'I ditched my morning subway transfer for a 24-pound e-bike that folds in three seconds. Forty-eight miles on one charge—and zero sweat.',
  },
  {
    id: 'deck-ugc-5',
    actorId: 'nia',
    actorName: 'Nia',
    hookQuote: '“Why I stopped paying $6 for coffee…”',
    title: 'Nia · Home Cafe Comparison',
    alt: 'UGC Creator Ad 5 — Nia lifestyle sofa vlog',
    image: MEDIA_URLS.IMG_7,
    brand: 'crumb&co',
    ratio: '4:5',
    duration: '15s',
    voiceStyle: 'Warm Creator',
    captionStyle: 'Bold Pop',
    prompt:
      'Stop scrolling if you spend $6 every morning on iced oat lattes. Here is how I pour the same creamy café cup at home for 95 cents.',
  },
  {
    id: 'deck-ugc-6',
    actorId: 'devon',
    actorName: 'Devon',
    hookQuote: '“Studio-grade creator voiceover…”',
    title: 'Devon · Podcast Mic Demo',
    alt: 'UGC Creator Ad 6 — Devon studio podcast demo',
    image: MEDIA_URLS.IMG_8,
    brand: 'Velo Nord',
    ratio: '16:9',
    duration: '15s',
    voiceStyle: 'Natural US',
    captionStyle: 'Editorial',
    prompt:
      'Studio-grade creator lip-sync in 60 seconds—drop your product link or voiceover and launch 6 paid social hooks before lunch.',
    defaultUnmuted: true,
  },
];

export const DEFAULT_BRAND_KITS: BrandKit[] = [
  {
    id: 'velo',
    name: 'Velo Nord',
    domain: 'velonord.com',
    industry: 'Urban Mobility',
    adCount: 12,
    image: MEDIA_URLS.IMG_14,
    primaryColor: '#141414',
    secondaryColor: '#EB6308',
    badgeTint: '#FFE27A',
    canvasColor: '#FAF8F4',
    font: 'Bricolage Grotesque',
    tagline: '24-lb commuter e-bikes built for city rhythm.',
    voiceTone: 'Direct & Plain-Spoken',
    guidelines:
      '24-lb lightweight city commuter e-bike with 50-mile removable battery. Highlight zero-sweat commute and 14-day test ride.',
    previewHeadline: 'Skip the traffic on a 24-lb commuter e-bike.',
    previewBody:
      '50-mile removable battery, whisper-quiet motor, and a 14-day risk-free test ride.',
    productCount: 6,
  },
  {
    id: 'crumb',
    name: 'crumb&co',
    domain: 'crumbcoffee.com',
    industry: 'Specialty Coffee & Bakery',
    adCount: 8,
    image: MEDIA_URLS.IMG_13,
    primaryColor: '#141414',
    secondaryColor: '#EB6308',
    badgeTint: '#FFE27A',
    canvasColor: '#FAF8F4',
    font: 'Bricolage Grotesque',
    tagline: 'Café-grade morning rituals poured at home.',
    voiceTone: 'Warm & Conversational',
    guidelines:
      'Specialty iced coffee concentrate for busy mornings. Emphasize 30-second prep and cafe taste at home.',
    previewHeadline: 'Barista-grade iced oat latte in 30 seconds.',
    previewBody:
      'Small-batch cold-brewed concentrate with zero added sugar and velvety oat foam.',
    productCount: 9,
  },
  {
    id: 'dewy',
    name: 'Dewy Lab',
    domain: 'dewylab.com',
    industry: 'Clinical Skincare',
    adCount: 19,
    image: MEDIA_URLS.IMG_11,
    primaryColor: '#141414',
    secondaryColor: '#EB6308',
    badgeTint: '#FFE27A',
    canvasColor: '#FAF8F4',
    font: 'Newsreader',
    tagline: 'Dermatologist-tested actives for 7-day radiance.',
    voiceTone: 'Crisp Editorial',
    guidelines:
      'Clean vitamin C skincare backed by 21-day clinical results. Keep tone calm, factual, and ingredient-first.',
    previewHeadline: 'Visible glow in 7 days with 15% Vitamin C.',
    previewBody:
      'Dermatologist-tested brightening serum with hyaluronic acid for sensitive skin.',
    productCount: 8,
  },
];

export const INITIAL_PRODUCTS: ProductItem[] = [
  {
    id: 'prod-velo-1',
    name: '24-lb City Commuter',
    brand: 'Velo Nord',
    price: '$1,290',
    category: 'Mobility',
    source: 'Shopify',
    inStock: true,
    description:
      'Ultra-light carbon folding e-bike with 48-mile battery range and 3-second train fold.',
    image: MEDIA_URLS.IMG_14,
    url: 'https://velonord.com/products/city-commuter',
    adsGenerated: 14,
  },
  {
    id: 'prod-crumb-1',
    name: 'Iced Oat Latte Pack',
    brand: 'crumb&co',
    price: '$24',
    category: 'Beverage',
    source: 'Shopify',
    inStock: true,
    description:
      'Barista-grade cold-brew concentrate with creamy oat blend. 25 café cups per bottle.',
    image: MEDIA_URLS.IMG_13,
    url: 'https://crumbcoffee.com/products/iced-oat-latte',
    adsGenerated: 9,
  },
  {
    id: 'prod-dewy-1',
    name: '15% Vitamin C Serum',
    brand: 'Dewy Lab',
    price: '$42',
    category: 'Skincare',
    source: 'URL Import',
    inStock: true,
    description:
      'Dermatologist-tested brightening serum for 7-day glass skin glow without irritation.',
    image: MEDIA_URLS.IMG_11,
    url: 'https://dewylab.com/products/vitamin-c-serum',
    adsGenerated: 19,
  },
  {
    id: 'prod-fizz-1',
    name: 'Citrus Spritz 12-Pack',
    brand: 'Fizzwell',
    price: '$32',
    category: 'Beverage',
    source: 'Shopify',
    inStock: true,
    description:
      'Zero-sugar botanical sparkling tonic with blood orange, yuzu, and light adaptogens.',
    image: MEDIA_URLS.IMG_15,
    url: 'https://drinkfizzwell.com/products/citrus-spritz',
    adsGenerated: 8,
  },
  {
    id: 'prod-kindred-1',
    name: 'Pastel Crew 4-Pack',
    brand: 'Kindred Socks',
    price: '$38',
    category: 'Apparel',
    source: 'Shopify',
    inStock: true,
    description:
      'Combed organic cotton ribbed crew socks in warm editorial pastel colorways.',
    image: MEDIA_URLS.IMG_16,
    url: 'https://kindredsocks.com/products/pastel-crew',
    adsGenerated: 7,
  },
  {
    id: 'prod-dewy-2',
    name: 'Barrier Night Cream',
    brand: 'Dewy Lab',
    price: '$48',
    category: 'Skincare',
    source: 'URL Import',
    inStock: true,
    description:
      'Rich ceramide and squalane overnight mask that locks in hydration for 24 hours.',
    image: MEDIA_URLS.IMG_19,
    url: 'https://dewylab.com/products/barrier-night-cream',
    adsGenerated: 11,
  },
];

export const TRACKED_COMPETITORS: TrackedCompetitor[] = [
  {
    id: 'tc-glowcraft',
    name: 'GlowCraft Skincare',
    activeAds: 42,
    avgDays: 34,
    tag: 'UGC',
    badgeTone: 'yellow',
    image: MEDIA_URLS.IMG_11,
  },
  {
    id: 'tc-metroride',
    name: 'MetroRide E-Bikes',
    activeAds: 28,
    avgDays: 21,
    tag: 'Video',
    badgeTone: 'blue',
    image: MEDIA_URLS.IMG_14,
  },
  {
    id: 'tc-roasthouse',
    name: 'RoastHouse Coffee',
    activeAds: 19,
    avgDays: 47,
    tag: 'Static',
    badgeTone: 'pink',
    image: MEDIA_URLS.IMG_13,
  },
];

export const COMPETITOR_ADS: CompetitorAd[] = [
  {
    id: 'comp-1',
    competitor: 'GlowCraft Skincare',
    platform: 'TikTok',
    formatLabel: 'UGC 9:16',
    title: '3-Second Problem Callout',
    daysActive: 46,
    hook: '“Stop layering five serums every morning—here’s the one bottle my dermatologist kept.”',
    image: MEDIA_URLS.IMG_11,
    ratio: '9:16',
  },
  {
    id: 'comp-2',
    competitor: 'MetroRide E-Bikes',
    platform: 'YouTube',
    formatLabel: '16:9 In-Stream',
    title: '5-Second Skip-Proof Demo',
    daysActive: 38,
    hook: '“Watch this 24-lb commuter bike fold in three seconds before the train doors close.”',
    image: MEDIA_URLS.IMG_14,
    ratio: '16:9',
  },
  {
    id: 'comp-3',
    competitor: 'RoastHouse Coffee',
    platform: 'Meta',
    formatLabel: 'Static 4:5',
    title: 'Price-Per-Cup Comparison',
    daysActive: 52,
    hook: '“$6.50 café iced latte vs $0.95 poured at home in 30 seconds. Same oat foam.”',
    image: MEDIA_URLS.IMG_13,
    ratio: '4:5',
  },
  {
    id: 'comp-4',
    competitor: 'SunSip Tonics',
    platform: 'Meta',
    formatLabel: 'Carousel 1:1',
    title: 'Social Proof Review Stack',
    daysActive: 29,
    hook: '“Zero sugar, zero afternoon crash—4,800 five-star reviews from former soda drinkers.”',
    image: MEDIA_URLS.IMG_15,
    ratio: '1:1',
  },
  {
    id: 'comp-5',
    competitor: 'LoomKnit Apparel',
    platform: 'TikTok',
    formatLabel: 'Spark Ad',
    title: 'Unboxing Bundle Hook',
    daysActive: 31,
    hook: '“Why everyone in Brooklyn swapped plain white crew socks for this 4-pack.”',
    image: MEDIA_URLS.IMG_16,
    ratio: '9:16',
  },
  {
    id: 'comp-6',
    competitor: 'GlowCraft Skincare',
    platform: 'YouTube',
    formatLabel: 'Shorts 9:16',
    title: 'Before & After 7-Day Test',
    daysActive: 24,
    hook: '“Day 1 vs Day 7 morning light check—no filter, just 3 drops of Vitamin C.”',
    image: MEDIA_URLS.IMG_19,
    ratio: '9:16',
  },
];

export const INITIAL_LIBRARY_ITEMS: LibraryItem[] = [
  {
    id: 'lib-1',
    type: 'ugc',
    title: '3-drop morning glow hook',
    brand: 'Dewy Lab',
    channel: 'TikTok & Reels',
    ratio: '9:16',
    badgeLabel: 'UGC 9:16',
    status: 'Ready',
    ageLabel: '2h ago',
    duration: '15s',
    image: MEDIA_URLS.IMG_11,
    promptOrScript:
      'My dermatologist told me to stop layering 5 serums. One drop of 15% Vitamin C gave me this morning glow in 7 days.',
    createdAt: '2026-12-09T07:00:00.000Z',
  },
  {
    id: 'lib-2',
    type: 'video',
    title: '24-lb commuter founder story',
    brand: 'Velo Nord',
    channel: 'YouTube In-Stream',
    ratio: '16:9',
    badgeLabel: 'Video 16:9',
    status: 'Exported',
    ageLabel: '5h ago',
    duration: '15s',
    image: MEDIA_URLS.IMG_14,
    promptOrScript:
      'Open on a 24-lb Velo Nord commuter e-bike gliding past morning traffic, cut to quick 1-hand fold.',
    createdAt: '2026-12-09T04:00:00.000Z',
  },
  {
    id: 'lib-3',
    type: 'image',
    title: 'Iced oat latte 30s pack',
    brand: 'crumb&co',
    channel: 'Meta Feed',
    ratio: '4:5',
    badgeLabel: 'Image 4:5',
    status: 'Ready',
    ageLabel: '1d ago',
    image: MEDIA_URLS.IMG_13,
    promptOrScript: 'Side-by-side iced oat latte comparison: $6.50 cafe cup vs $0.95 home pour.',
    createdAt: '2026-12-08T09:00:00.000Z',
  },
  {
    id: 'lib-4',
    type: 'image',
    title: 'Spring pastel sock lookbook',
    brand: 'Kindred',
    channel: 'Pinterest Ads',
    ratio: '2:3',
    badgeLabel: 'Pin 2:3',
    status: 'Exported',
    ageLabel: '1d ago',
    image: MEDIA_URLS.IMG_16,
    promptOrScript: 'Editorial flatlay of pastel ribbed crew socks on warm stone surface.',
    createdAt: '2026-12-08T06:00:00.000Z',
  },
  {
    id: 'lib-5',
    type: 'ugc',
    title: 'Zero-sugar spritz taste test',
    brand: 'Fizzwell',
    channel: 'TikTok Spark',
    ratio: '9:16',
    badgeLabel: 'UGC 9:16',
    status: 'Ready',
    ageLabel: '2d ago',
    duration: '15s',
    image: MEDIA_URLS.IMG_15,
    promptOrScript:
      'Swapped my 3 PM energy crash for cold-pressed yuzu and botanicals—crisp fizz, zero sugar.',
    createdAt: '2026-12-07T09:00:00.000Z',
  },
  {
    id: 'lib-6',
    type: 'ugc',
    title: 'Morning coffee swap script',
    brand: 'crumb&co',
    channel: 'Instagram Reels',
    ratio: '9:16',
    badgeLabel: 'UGC 9:16',
    status: 'Ready',
    ageLabel: '3d ago',
    duration: '15s',
    image: MEDIA_URLS.IMG_3,
    promptOrScript:
      'Stop scrolling if you spend $6 every morning on iced oat lattes. Pour the same cup for 95 cents.',
    createdAt: '2026-12-06T09:00:00.000Z',
  },
  {
    id: 'lib-7',
    type: 'video',
    title: 'Vitamin C retargeting bumper',
    brand: 'Dewy Lab',
    channel: 'YouTube Bumper',
    ratio: '16:9',
    badgeLabel: 'Video 6s',
    status: 'Exported',
    ageLabel: '4d ago',
    duration: '6s',
    image: MEDIA_URLS.IMG_19,
    promptOrScript: '6-second glass skin texture close-up with dermatologist-tested seal.',
    createdAt: '2026-12-05T09:00:00.000Z',
  },
  {
    id: 'lib-8',
    type: 'image',
    title: 'Subway pass comparison card',
    brand: 'Velo Nord',
    channel: 'Facebook Carousel',
    ratio: '1:1',
    badgeLabel: 'Image 1:1',
    status: 'Ready',
    ageLabel: '5d ago',
    image: MEDIA_URLS.IMG_TRAIN_FOLD,
    promptOrScript: 'Clean comparison card showing 3-second train fold and zero monthly pass cost.',
    createdAt: '2026-12-04T09:00:00.000Z',
  },
];

export const INITIAL_SOCIAL_ACCOUNTS: SocialAccountItem[] = [
  {
    id: 'meta',
    name: 'Meta Ads Manager',
    handleOrSummary: 'Velo Nord Ad Account · ID act_4829103',
    channelSpec: 'Facebook & IG Feed',
    connected: true,
    iconBg: 'blue',
    iconKey: 'meta',
  },
  {
    id: 'tiktok',
    name: 'TikTok Ads Manager',
    handleOrSummary: '@velonord.official · Spark Ads enabled',
    channelSpec: '9:16 Spark & In-Feed',
    connected: true,
    iconBg: 'yellow',
    iconKey: 'tiktok',
  },
  {
    id: 'youtube',
    name: 'Google & YouTube Ads',
    handleOrSummary: 'Velo Nord Performance · Demand Gen',
    channelSpec: 'In-Stream, Shorts & PMax',
    connected: true,
    iconBg: 'mint',
    iconKey: 'youtube',
  },
  {
    id: 'instagram',
    name: 'Instagram Business',
    handleOrSummary: 'Publish Reels, Stories, and Carousels directly.',
    channelSpec: 'Reels & Stories',
    connected: false,
    iconBg: 'pink',
    iconKey: 'instagram',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn Ads',
    handleOrSummary: 'Push B2B Sponsored Content and Lead Gen Forms.',
    channelSpec: 'B2B Pipeline',
    connected: false,
    iconBg: 'blue',
    iconKey: 'linkedin',
  },
  {
    id: 'pinterest',
    name: 'Pinterest Ads',
    handleOrSummary: 'Export 2:3 Pins and Shopping Catalog campaigns.',
    channelSpec: '2:3 Pins & Catalog',
    connected: false,
    iconBg: 'pink',
    iconKey: 'pinterest',
  },
];

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'starter',
    name: 'Starter',
    subtitle: 'For solo founders launching first paid creatives.',
    monthlyPrice: 39,
    annualPrice: 31,
    credits: 150,
    creditsBadge: '150 credits',
    features: [
      '150 monthly AI credits',
      '2 Brand Kits & Shopify sync',
      '500+ AI UGC avatars',
      '1080p MP4 & PNG exports',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    subtitle: 'For DTC brands scaling Meta, TikTok & YouTube.',
    monthlyPrice: 89,
    annualPrice: 71,
    credits: 500,
    creditsBadge: 'Current Plan',
    highlighted: true,
    features: [
      '500 monthly AI credits',
      'Unlimited Brand Kits & custom avatars',
      'All 1,500+ AI actors & voice cloning',
      'Competitor Spy + direct ad account publishing',
    ],
  },
  {
    id: 'agency',
    name: 'Agency',
    subtitle: 'For performance teams managing multiple stores.',
    monthlyPrice: 249,
    annualPrice: 199,
    credits: 2000,
    creditsBadge: '2,000 credits',
    features: [
      '2,000 monthly AI credits',
      '10 team seats & client workspaces',
      '4K Veo video renders & priority queue',
      'Dedicated creative strategist & API access',
    ],
  },
];

export const INITIAL_INVOICES: InvoiceRecord[] = [
  {
    id: 'inv-dec-1',
    date: 'Dec 1, 2026',
    description: 'Growth Plan — Monthly',
    amount: '$79.00',
    status: 'Paid',
  },
  {
    id: 'inv-nov-1',
    date: 'Nov 1, 2026',
    description: 'Growth Plan — Monthly',
    amount: '$79.00',
    status: 'Paid',
  },
  {
    id: 'inv-oct-18',
    date: 'Oct 18, 2026',
    description: '500 Top-up Credits',
    amount: '$19.00',
    status: 'Paid',
  },
  {
    id: 'inv-oct-1',
    date: 'Oct 1, 2026',
    description: 'Growth Plan — Monthly',
    amount: '$79.00',
    status: 'Paid',
  },
];

export const DEFAULT_USER_PROFILE: UserProfileState = {
  fullName: 'Hanna Lindholm',
  email: 'hanna@velonord.com',
  company: 'Velo Nord Studio',
  role: 'Creative Lead',
  defaultLanguage: 'en-US',
  timezone: 'Europe/Stockholm',
  avatar: MEDIA_URLS.IMG_3,
};

export const DEFAULT_SUBSCRIPTION: SubscriptionState = {
  planId: 'growth',
  planName: 'Growth Plan',
  billingCycle: 'monthly',
  monthlyPrice: 79,
  creditsRemaining: 1685,
  creditsTotal: 2500,
  nextBillingDate: 'Jan 1, 2027',
  autoRenew: true,
  cardBrand: 'Visa',
  cardLast4: '4242',
  cardExpiry: '08/2028',
  billingEmail: 'billing@velonord.com',
  companyName: 'Velo Nord AB',
  taxId: 'SE-559128-0412',
  invoices: INITIAL_INVOICES,
};

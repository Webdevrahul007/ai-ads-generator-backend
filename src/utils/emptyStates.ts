export type EmptyStateMode = 'populated' | 'empty' | 'no-matches';

export type EmptyStateShortcutKey = 'ugc' | 'image' | 'seo';

export interface EmptyStateShortcutConfig {
  key: EmptyStateShortcutKey;
  title: string;
  subtitle: string;
  to: '/ugc-ads' | '/ai-image-ads' | '/seo-blog-posts';
  tone: 'pink' | 'blue' | 'mint';
}

export type EmptyStatePageKey =
  | 'library'
  | 'libraryFiltered'
  | 'brandKits'
  | 'products'
  | 'productsFiltered'
  | 'competitor'
  | 'competitorFiltered'
  | 'seoBlogPosts'
  | 'ugcDeck'
  | 'imageDeck'
  | 'videoDeck'
  | 'socialAccounts'
  | 'invoices';

export interface EmptyStatePreset {
  title: string;
  description: string;
  primaryLabel: string;
  secondaryLabel?: string;
  countSingular?: string;
  countPlural?: string;
}

export const DEFAULT_EMPTY_STATE_SHORTCUTS: readonly EmptyStateShortcutConfig[] = [
  {
    key: 'ugc',
    title: 'UGC Video Ad',
    subtitle: 'Script + AI creator',
    to: '/ugc-ads',
    tone: 'pink',
  },
  {
    key: 'image',
    title: 'AI Image Ad',
    subtitle: 'Static + carousel formats',
    to: '/ai-image-ads',
    tone: 'blue',
  },
  {
    key: 'seo',
    title: 'SEO Blog Post',
    subtitle: 'Search-ranked articles',
    to: '/seo-blog-posts',
    tone: 'mint',
  },
] as const;

export const PAGE_EMPTY_STATE_PRESETS: Record<EmptyStatePageKey, EmptyStatePreset> = {
  library: {
    title: 'No creatives created yet',
    description:
      'Start by generating your first UGC video, AI image ad, or SEO blog post. Every finished asset appears here ready to export or publish.',
    primaryLabel: 'Create Your First Ad',
    secondaryLabel: 'Import Brand URL',
    countSingular: 'saved asset',
    countPlural: 'saved assets',
  },
  libraryFiltered: {
    title: 'No matching creatives found',
    description:
      'No saved assets match your current search or filters. Reset filters to view your full library or generate a fresh ad.',
    primaryLabel: 'Reset Filters',
    secondaryLabel: 'Create New Ad',
  },
  brandKits: {
    title: 'No brand kits created yet',
    description:
      'Import your website URL to extract logos, color palettes, typography, and brand voice so every AI ad stays on-brand.',
    primaryLabel: 'Create Brand Kit',
    secondaryLabel: 'Import Brand URL',
    countSingular: 'brand kit',
    countPlural: 'brand kits',
  },
  products: {
    title: 'No products imported yet',
    description:
      'Paste any product URL or connect your Shopify store so AdCrex can pull verified pricing, imagery, and selling points into every ad.',
    primaryLabel: 'Import Product URL',
    secondaryLabel: 'Connect Shopify Store',
    countSingular: 'synced product',
    countPlural: 'synced products',
  },
  productsFiltered: {
    title: 'No products in this category',
    description:
      'There are no imported products under this category yet. View all products or paste a product URL to add one.',
    primaryLabel: 'Show All Products',
    secondaryLabel: 'Import Product URL',
  },
  competitor: {
    title: 'No competitor ads tracked yet',
    description:
      'Enter any competitor brand or Ad Library URL above to track winning creatives across Meta, TikTok, and YouTube.',
    primaryLabel: 'Track a Competitor',
    secondaryLabel: 'Create Your First Ad',
    countSingular: 'tracked ad',
    countPlural: 'tracked ads',
  },
  competitorFiltered: {
    title: 'No active ads on this channel',
    description:
      'None of your tracked competitors have active ads on this channel right now. Switch back to all channels or track a new brand.',
    primaryLabel: 'Show All Channels',
    secondaryLabel: 'Track a Competitor',
  },
  seoBlogPosts: {
    title: 'No SEO blog posts yet',
    description:
      'Describe your topic or paste a reference URL in the composer below to generate search-ranked, brand-voiced articles.',
    primaryLabel: 'Write Your First Post',
    secondaryLabel: 'Import Brand URL',
    countSingular: 'blog post',
    countPlural: 'blog posts',
  },
  ugcDeck: {
    title: 'No UGC video ads yet',
    description:
      'Pick an AI creator and write your hook script in the bottom composer to generate vertical, square, or widescreen UGC videos.',
    primaryLabel: 'Write Hook Script',
    secondaryLabel: 'Choose AI Creator',
    countSingular: 'UGC video',
    countPlural: 'UGC videos',
  },
  imageDeck: {
    title: 'No AI image ads yet',
    description:
      'Describe your static or carousel ad concept in the composer below to generate export-ready creatives in seconds.',
    primaryLabel: 'Write Image Prompt',
    secondaryLabel: 'Import Brand URL',
    countSingular: 'image ad',
    countPlural: 'image ads',
  },
  videoDeck: {
    title: 'No AI video ads yet',
    description:
      'Describe a scene, paste a hook, or attach a product clip in the bottom composer to render launch-ready video ads.',
    primaryLabel: 'Write Video Prompt',
    secondaryLabel: 'Import Brand URL',
    countSingular: 'video ad',
    countPlural: 'video ads',
  },
  socialAccounts: {
    title: 'No social channels available',
    description:
      'Connect your paid social accounts once to publish generated creatives directly and pull live attribution metrics.',
    primaryLabel: 'Create Your First Ad',
    secondaryLabel: 'Import Brand URL',
    countSingular: 'connected channel',
    countPlural: 'connected channels',
  },
  invoices: {
    title: 'No invoices yet',
    description:
      'Your subscription receipts and extra credit pack invoices will appear here automatically after your first billing cycle.',
    primaryLabel: 'Explore Plans',
    countSingular: 'invoice',
    countPlural: 'invoices',
  },
};

export function resolveEmptyStateMode(
  totalCount: number,
  filteredCount: number = totalCount,
): EmptyStateMode {
  if (totalCount <= 0) return 'empty';
  if (filteredCount <= 0) return 'no-matches';
  return 'populated';
}

export function formatEmptyCountLabel(
  count: number,
  singular: string,
  plural?: string,
): string {
  const safeCount = Math.max(0, Math.floor(count));
  const unit = safeCount === 1 ? singular : (plural ?? `${singular}s`);
  return `${safeCount} ${unit}`;
}

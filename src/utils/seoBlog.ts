import { MEDIA_URLS } from '../assets/mediaUrls';
import type {
  ResolvedSeoArticlePreview,
  SeoBlogPost,
  SeoSearchIntent,
  SeoWordCountOption,
  SeoWritingTone,
} from '../types';

export const DEFAULT_SEO_PROMPT =
  'Best lightweight commuter e-bikes for city riders in 2027 — target keyword: lightweight commuter e-bike';

export const SEO_TONE_OPTIONS = [
  { value: 'Editorial', label: 'Editorial', hint: 'Magazine-style authority guide' },
  { value: 'How-To Guide', label: 'How-To Guide', hint: 'Step-by-step actionable walkthrough' },
  { value: 'Comparison', label: 'Comparison', hint: 'Side-by-side buyer matrix' },
] as const;

export const SEO_WORD_COUNT_OPTIONS = [
  { value: '1,200 words', label: '1,200 words', hint: 'Standard ranking article' },
  { value: '2,000 words', label: '2,000 words', hint: 'Pillar long-form guide' },
  { value: '800 words', label: '800 words', hint: 'Concise quick-read post' },
] as const;

export const SEO_INTENT_OPTIONS = [
  { value: 'Commercial', label: 'Commercial', hint: 'High-intent product buyers' },
  { value: 'Informational', label: 'Informational', hint: 'Top-of-funnel organic discovery' },
] as const;

const COVER_IMAGE_POOL = [
  MEDIA_URLS.IMG_14,
  MEDIA_URLS.IMG_13,
  MEDIA_URLS.IMG_15,
  MEDIA_URLS.IMG_16,
  MEDIA_URLS.IMG_19,
  MEDIA_URLS.IMG_TRAIN_FOLD,
] as const;

export const INITIAL_SEO_BLOG_POSTS: SeoBlogPost[] = [
  {
    id: 'seo-velo-ebikes',
    brand: 'Velo Nord',
    keyword: 'lightweight commuter e-bike',
    title: 'Best Lightweight Commuter E-Bikes',
    fullTitle: 'Best Lightweight Commuter E-Bikes for City Riders in 2027',
    slug: '/blog/best-lightweight-commuter-ebikes-2027',
    readTimeLabel: '6 min read',
    categoryLabel: 'Buying Guide',
    author: 'Velo Nord Editorial',
    publishedDate: 'Dec 12, 2026',
    summary:
      'Compare 24-lb folding commuter e-bikes, real-world city range, and daily ride savings.',
    wordCountLabel: '1,240 words',
    wordBadgeTone: 'yellow',
    seoScore: 94,
    image: MEDIA_URLS.IMG_14,
    imageAlt: 'Best Lightweight Commuter E-Bikes for City Riders in 2027',
    posted: false,
    tone: 'Editorial',
    searchIntent: 'Commercial',
    metaDescription:
      'Compare 24-lb folding commuter e-bikes, real-world city range, and daily ride savings for urban riders.',
    introParagraph:
      'Carrying a 55-pound electric bike up a third-floor walk-up gets old fast. Modern urban commuters want assist power that climbs steep bridges without sacrificing portability on trains or apartment stairs.',
    benchmarksTitle: 'Quick Spec Benchmarks',
    benchmarks: [
      { label: 'Target Weight', value: '24–28 lbs' },
      { label: 'Real City Range', value: '38–45 mi' },
      { label: 'Full Charge', value: '2.5 hrs' },
    ],
    outline: [
      {
        heading: 'What actually makes an e-bike city-ready',
        summary:
          'After testing six lightweight commuter e-bike frames across wet cobblestones and 14-mile round trips, three specs separated daily riders from garage dust collectors: total curb weight under 30 lbs, removable battery charging, and torque-sensor smoothness.',
      },
      {
        heading: 'Why torque sensors beat cadence assist in traffic',
        summary:
          'A torque sensor matches motor output to pedal pressure instantaneously, giving you predictable starts at green lights instead of sudden lurches in crowded bike lanes.',
      },
    ],
  },
  {
    id: 'seo-crumb-bakery',
    brand: 'crumb&co',
    keyword: 'artisan bakery delivery',
    title: 'Scaling Local Bakery Subscriptions',
    fullTitle: 'Scaling Local Bakery Subscriptions Without Morning Waste',
    slug: '/blog/scaling-local-bakery-subscriptions',
    readTimeLabel: '7 min read',
    categoryLabel: 'Playbook',
    author: 'crumb&co Editorial',
    publishedDate: 'Dec 10, 2026',
    summary:
      'How neighborhood cafes turn morning pastry drops into recurring local subscriptions.',
    wordCountLabel: '1,480 words',
    wordBadgeTone: 'yellow',
    seoScore: 91,
    image: MEDIA_URLS.IMG_13,
    imageAlt: 'Scaling Local Bakery Subscriptions',
    posted: true,
    tone: 'How-To Guide',
    searchIntent: 'Commercial',
    metaDescription:
      'Learn how neighborhood bakeries launch profitable morning pastry subscriptions with predictable bake schedules and hyper-local delivery routes.',
    introParagraph:
      'Walk-in pastry revenue fluctuates wildly with rainstorms and weekday foot traffic. Neighborhood bakeries that lock in recurring morning box drops turn unpredictable ovens into steady weekly cash flow.',
    benchmarksTitle: 'Subscription Unit Benchmarks',
    benchmarks: [
      { label: 'Pre-Order Cutoff', value: '48 hrs' },
      { label: 'Margin Lift', value: '+18%' },
      { label: '90-Day Retention', value: '74%' },
    ],
    outline: [
      {
        heading: 'Structuring weekly and weekend bake tiers',
        summary:
          'Pairing country sourdough loaves with rotating seasonal viennoiserie raises average order value while keeping flour, butter, and lamination schedules predictable for early-morning bakers.',
      },
      {
        heading: 'Local SEO pages that convert morning searchers',
        summary:
          'Neighborhood-specific landing pages targeting artisan bakery delivery capture high-intent subscribers organically before you spend a dollar on paid social ads.',
      },
    ],
  },
  {
    id: 'seo-fizzwell-sodas',
    brand: 'FizzWell',
    keyword: 'prebiotic citrus soda',
    title: 'Low-Sugar Botanical Sodas Guide',
    fullTitle: 'Low-Sugar Botanical Sodas Guide: 2027 Taste & Fiber Rankings',
    slug: '/blog/low-sugar-botanical-sodas-guide',
    readTimeLabel: '5 min read',
    categoryLabel: 'Comparison',
    author: 'FizzWell Editorial',
    publishedDate: 'Dec 08, 2026',
    summary:
      'Ingredient breakdown, gut-friendly fiber claims, and flavor rankings for 2027.',
    wordCountLabel: '1,120 words',
    wordBadgeTone: 'blue',
    seoScore: 89,
    image: MEDIA_URLS.IMG_15,
    imageAlt: 'Low-Sugar Botanical Sodas Compared',
    posted: false,
    tone: 'Comparison',
    searchIntent: 'Commercial',
    metaDescription:
      'An evidence-based guide to low-sugar botanical and prebiotic citrus sodas in 2027—comparing plant fiber dosage, natural sweeteners, and crispness.',
    introParagraph:
      'Better-for-you soda shelves are crowded with bold gut-health claims and stevia aftertastes. We blind-tasted twelve sparkling citrus cans to see which botanical formulas actually earn a spot in your fridge.',
    benchmarksTitle: 'Can Nutrition Benchmarks',
    benchmarks: [
      { label: 'Added Sugar', value: '2–4 g' },
      { label: 'Plant Fiber', value: '6–9 g' },
      { label: 'Calories / Can', value: '35 kcal' },
    ],
    outline: [
      {
        heading: 'Reading the prebiotic fiber label accurately',
        summary:
          'Chicory root inulin, organic agave fiber, and Jerusalem artichoke differ meaningfully in digestive tolerance and effervescence—aim for 6 to 9 grams per can without artificial stabilizers.',
      },
      {
        heading: 'Why cold-pressed citrus beats synthetic extracts',
        summary:
          'Real blood orange, yuzu, and Meyer lemon peel oils deliver crisp aroma on the first pour, letting brands cut sweetener levels in half while keeping a clean finish.',
      },
    ],
  },
  {
    id: 'seo-kindred-capsule',
    brand: 'Kindred',
    keyword: 'organic linen knitwear',
    title: '12-Piece Capsule Wardrobe',
    fullTitle: 'Building a 12-Piece Organic Linen Capsule Wardrobe for Travel',
    slug: '/blog/12-piece-organic-linen-capsule-wardrobe',
    readTimeLabel: '9 min read',
    categoryLabel: 'Style Guide',
    author: 'Kindred Editorial',
    publishedDate: 'Dec 05, 2026',
    summary:
      'Essential breathable layers and neutral pairings built for year-round travel.',
    wordCountLabel: '1,860 words',
    wordBadgeTone: 'yellow',
    seoScore: 93,
    image: MEDIA_URLS.IMG_16,
    imageAlt: 'Building a 12-Piece Capsule Wardrobe',
    posted: false,
    tone: 'Editorial',
    searchIntent: 'Informational',
    metaDescription:
      'Build a versatile 12-piece organic linen knitwear capsule wardrobe designed for effortless carry-on packing and four-season layering.',
    introParagraph:
      'Overpacking turns effortless city trips into suitcase wrestling matches. Starting with twelve breathable organic linen and fine-gauge knit pieces unlocks over three dozen outfits inside a single carry-on.',
    benchmarksTitle: 'Capsule Packing Benchmarks',
    benchmarks: [
      { label: 'Core Pieces', value: '12 items' },
      { label: 'Outfit Combos', value: '36+ looks' },
      { label: 'Bag Footprint', value: '1 Carry-On' },
    ],
    outline: [
      {
        heading: 'Selecting a cohesive four-tone neutral palette',
        summary:
          'Anchoring your wardrobe around warm oat, chalk white, slate charcoal, and muted sage guarantees every top pairs seamlessly with every tailored trouser or knit skirt.',
      },
      {
        heading: 'Why linen-cotton knit blends resist carry-on creasing',
        summary:
          'A medium-weight knit drape releases fold lines within twenty minutes of hanging, keeping shirts and cardigans dinner-ready straight out of compression cubes.',
      },
    ],
  },
  {
    id: 'seo-adcrex-calendar',
    brand: 'AdCrex',
    keyword: 'dtc content calendar',
    title: 'Organic SEO + Paid Creative',
    fullTitle: 'Planning an Organic SEO + Paid Creative DTC Content Calendar',
    slug: '/blog/organic-seo-paid-creative-calendar',
    readTimeLabel: '6 min read',
    categoryLabel: 'Growth Guide',
    author: 'AdCrex Editorial',
    publishedDate: 'Dec 03, 2026',
    summary:
      'Align search-ranked editorial guides with high-intent retargeting ad angles.',
    wordCountLabel: '1,310 words',
    wordBadgeTone: 'blue',
    seoScore: 90,
    image: MEDIA_URLS.IMG_19,
    imageAlt: 'Planning Organic SEO + Paid Creative',
    posted: true,
    tone: 'How-To Guide',
    searchIntent: 'Informational',
    metaDescription:
      'Turn top-ranking SEO blog articles into paid social retargeting campaigns with a unified DTC content calendar that lowers blended CAC.',
    introParagraph:
      'Most ecommerce teams run SEO blogs and paid social ads in completely separate silos. Connecting your search calendar directly to creative sprints turns high-intent blog readers into your cheapest retargeting audience.',
    benchmarksTitle: 'Blended Funnel Benchmarks',
    benchmarks: [
      { label: 'CAC Reduction', value: '-27%' },
      { label: 'Sprint Cadence', value: 'Weekly' },
      { label: 'Retarget ROAS', value: '4.2x' },
    ],
    outline: [
      {
        heading: 'Mapping commercial search queries to 3-second ad hooks',
        summary:
          'Every comparison keyword your shoppers type into Google reveals the exact objection your UGC videos and static image ads should answer immediately.',
      },
      {
        heading: 'Running the Tuesday-article, Thursday-ad publish loop',
        summary:
          'Publish one pillar SEO post early in the week, spin three visual ad variations from its spec callouts, and retarget readers who scrolled past 50% depth.',
      },
    ],
  },
  {
    id: 'seo-adcrex-benchmarks',
    brand: 'AdCrex',
    keyword: 'ecommerce seo benchmarks',
    title: 'Comparison Post Playbook',
    fullTitle: 'High-Converting Comparison Post Playbook for Ecommerce Brands',
    slug: '/blog/ecommerce-comparison-post-playbook',
    readTimeLabel: '10 min read',
    categoryLabel: 'Benchmark Report',
    author: 'AdCrex Editorial',
    publishedDate: 'Nov 29, 2026',
    summary:
      'Structure buyer comparison tables and internal product CTAs for 2x organic signups.',
    wordCountLabel: '2,050 words',
    wordBadgeTone: 'yellow',
    seoScore: 95,
    image: MEDIA_URLS.IMG_TRAIN_FOLD,
    imageAlt: 'High-Converting Comparison Post Playbook',
    posted: false,
    tone: 'Comparison',
    searchIntent: 'Commercial',
    metaDescription:
      'Benchmark-backed framework for ecommerce comparison posts—covering above-the-fold verdict cards, feature matrices, and product CTA placement.',
    introParagraph:
      'Shoppers searching "Brand A vs Brand B" already have a credit card within arm’s reach. How you structure verdict summaries, honest trade-offs, and product links decides whether those clicks convert.',
    benchmarksTitle: 'Conversion Benchmarks',
    benchmarks: [
      { label: 'Organic Signups', value: '2.1x lift' },
      { label: 'Avg. Time on Page', value: '4m 18s' },
      { label: 'PDP Click-Through', value: '14.6%' },
    ],
    outline: [
      {
        heading: 'Lead with scannable verdict blocks above the fold',
        summary:
          'Placing a clean three-row summary callout directly beneath your introduction captures featured snippets and helps decisive buyers jump straight to their ideal pick.',
      },
      {
        heading: 'Transparent trade-offs outperform hype-heavy tables',
        summary:
          'Clearly calling out who each option is best for—and where competitors fit better—doubles reader trust and lifts assisted checkout conversion across desktop and mobile.',
      },
    ],
  },
];

export function formatSeoDeckBadge(count: number): string {
  return `SEO Blog Deck · ${count} Generated ${count === 1 ? 'Post' : 'Posts'}`;
}

export function countUnpostedSeoPosts(posts: readonly SeoBlogPost[]): number {
  return posts.reduce((acc, post) => (post.posted ? acc : acc + 1), 0);
}

export function suggestSeoKeywords(
  prompt: string,
  tone: SeoWritingTone,
  intent: SeoSearchIntent,
): string {
  const base = prompt.trim() || DEFAULT_SEO_PROMPT;
  const cluster =
    intent === 'Commercial'
      ? tone === 'Comparison'
        ? 'buyer comparison table, best value picks, pricing breakdown'
        : '2027 buyer guide, pros & cons, top-rated picks'
      : 'step-by-step checklist, expert tips, FAQ schema';

  if (base.toLowerCase().includes(cluster.toLowerCase())) {
    return base;
  }

  return `${base} · keywords: ${cluster}`;
}

function slugifyTitle(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
  return `/blog/${slug || 'seo-article'}`;
}

function estimateReadTimeLabel(wordCountLabel: string): string {
  const numeric = parseInt(wordCountLabel.replace(/[^0-9]/g, ''), 10);
  const words = Number.isFinite(numeric) && numeric > 0 ? numeric : 1200;
  const minutes = Math.max(3, Math.round(words / 210));
  return `${minutes} min read`;
}

function extractKeywordFromPrompt(prompt: string, fallbackBrand: string): string {
  const match = prompt.match(/target keyword:\s*([^·|—\n]+)/i);
  if (match && match[1].trim().length > 0) {
    return match[1].trim().toLowerCase().slice(0, 42);
  }
  const cleaned = prompt
    .replace(/https?:\/\/\S+/g, '')
    .replace(/·\s*keywords:.*$/i, '')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 4)
    .join(' ')
    .toLowerCase();
  return cleaned || `${fallbackBrand.toLowerCase()} seo guide`;
}

const TRAILING_STOP_WORDS = new Set([
  'for',
  'in',
  'of',
  'with',
  'to',
  'and',
  'or',
  'the',
  'a',
  'an',
  'on',
]);

function buildTitleFromPrompt(prompt: string, tone: SeoWritingTone): string {
  const stripped = prompt
    .replace(/—\s*target keyword:.*$/i, '')
    .replace(/·\s*keywords:.*$/i, '')
    .replace(/https?:\/\/\S+/g, '')
    .trim();

  if (!stripped) {
    return tone === 'Comparison'
      ? 'Product Comparison Guide'
      : tone === 'How-To Guide'
        ? 'Step-by-Step Growth Playbook'
        : '2027 Editorial Buyer Guide';
  }

  const tokens = stripped.split(/\s+/).slice(0, 5);
  while (tokens.length > 2 && TRAILING_STOP_WORDS.has(tokens[tokens.length - 1].toLowerCase())) {
    tokens.pop();
  }
  const formatted = tokens
    .map((word, idx) =>
      idx === 0 || !TRAILING_STOP_WORDS.has(word.toLowerCase())
        ? word.charAt(0).toUpperCase() + word.slice(1)
        : word.toLowerCase(),
    )
    .join(' ');
  return formatted.length > 44 ? `${formatted.slice(0, 41).trimEnd()}...` : formatted;
}

function computeWordCountLabel(option: SeoWordCountOption, seed: number): string {
  const offset = ((seed % 5) + 1) * 30;
  if (option === '2,000 words') {
    return `${(2000 + offset).toLocaleString('en-US')} words`;
  }
  if (option === '800 words') {
    return `${(800 + offset).toLocaleString('en-US')} words`;
  }
  return `${(1200 + offset).toLocaleString('en-US')} words`;
}

export function buildGeneratedSeoPost(params: {
  prompt: string;
  brand: string;
  tone: SeoWritingTone;
  wordCount: SeoWordCountOption;
  intent: SeoSearchIntent;
  existingCount: number;
  sourceUrl?: string;
}): SeoBlogPost {
  const brand = params.brand.trim() || 'Velo Nord';
  const keyword = extractKeywordFromPrompt(params.prompt, brand);
  const title = buildTitleFromPrompt(params.prompt, params.tone);
  const seoScore = Math.min(98, 90 + ((params.existingCount + params.prompt.length) % 8));
  const wordCountLabel = computeWordCountLabel(params.wordCount, params.existingCount);
  const image = COVER_IMAGE_POOL[params.existingCount % COVER_IMAGE_POOL.length];
  const wordBadgeTone = params.existingCount % 2 === 0 ? 'yellow' : 'blue';
  const categoryLabel =
    params.tone === 'Comparison'
      ? 'Comparison'
      : params.tone === 'How-To Guide'
        ? 'How-To Guide'
        : 'Buying Guide';

  const summary =
    params.intent === 'Commercial'
      ? `Conversion-focused ${params.tone.toLowerCase()} for ${brand} targeting “${keyword}” with buyer CTAs.`
      : `Search-optimized ${params.tone.toLowerCase()} for ${brand} built around “${keyword}” and FAQ schema.`;

  return {
    id: `seo-gen-${Date.now()}-${params.existingCount}`,
    brand,
    keyword,
    title,
    fullTitle: `${title} — Complete ${brand} ${categoryLabel}`,
    slug: slugifyTitle(title),
    readTimeLabel: estimateReadTimeLabel(wordCountLabel),
    categoryLabel,
    author: `${brand} Editorial`,
    publishedDate: 'Dec 13, 2026',
    summary,
    wordCountLabel,
    wordBadgeTone,
    seoScore,
    image,
    imageAlt: title,
    posted: false,
    tone: params.tone,
    searchIntent: params.intent,
    sourceUrl: params.sourceUrl?.trim() || undefined,
    metaDescription: `${title} — ${summary}`,
    introParagraph: `Shoppers searching for “${keyword}” want clear trade-offs and real-world numbers rather than generic marketing fluff. Here is how ${brand} structures this ${params.tone.toLowerCase()} to capture ${params.intent.toLowerCase()} intent.`,
    benchmarksTitle: 'Quick Spec Benchmarks',
    benchmarks: [
      { label: 'Target Score', value: `SEO ${seoScore}` },
      { label: 'Article Depth', value: wordCountLabel.replace(' words', ' w') },
      { label: 'Search Intent', value: params.intent },
    ],
    outline: [
      {
        heading: `What buyers evaluate when researching ${keyword}`,
        summary: `Aligning your opening 150 words with ${params.intent.toLowerCase()} intent answers top shopper objections immediately and lifts scroll depth past the first spec callout.`,
      },
      {
        heading: `How ${brand} stands out in real-world testing`,
        summary:
          'Pairing structured H2/H3 comparisons with transparent trade-offs and contextual product links turns organic blog traffic into high-converting store visits.',
      },
    ],
  };
}

export function buildSeoArticlePreviewData(post: SeoBlogPost): ResolvedSeoArticlePreview {
  const categoryLabel =
    post.categoryLabel ??
    (post.tone === 'Comparison'
      ? 'Comparison'
      : post.tone === 'How-To Guide'
        ? 'How-To Guide'
        : 'Buying Guide');

  const leadSection = post.outline[0] ?? {
    heading: `What matters most for ${post.keyword}`,
    summary: post.summary,
  };

  const closingSection = post.outline[1] ?? {
    heading: `Key takeaways for ${post.brand} shoppers`,
    summary: post.metaDescription,
  };

  return {
    fullTitle: post.fullTitle ?? post.title,
    slug: post.slug ?? slugifyTitle(post.title),
    readTimeLabel: post.readTimeLabel ?? estimateReadTimeLabel(post.wordCountLabel),
    categoryLabel,
    author: post.author ?? `${post.brand} Editorial`,
    publishedDate: post.publishedDate ?? 'Dec 12, 2026',
    introParagraph: post.introParagraph ?? post.summary,
    leadSection,
    closingSection,
    benchmarksTitle: post.benchmarksTitle ?? 'Quick Spec Benchmarks',
    benchmarks:
      post.benchmarks && post.benchmarks.length > 0
        ? post.benchmarks
        : [
            { label: 'SEO Score', value: `${post.seoScore}/100` },
            { label: 'Word Count', value: post.wordCountLabel },
            { label: 'Search Intent', value: post.searchIntent },
          ],
  };
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function serializeSeoArticleHtml(post: SeoBlogPost): string {
  const preview = buildSeoArticlePreviewData(post);
  const benchmarkHtml = preview.benchmarks
    .map(
      (item) =>
        `    <li><strong>${escapeHtmlText(item.label)}:</strong> ${escapeHtmlText(item.value)}</li>`,
    )
    .join('\n');

  return [
    `<article data-slug="${escapeHtmlText(preview.slug)}">`,
    `  <!-- Meta: ${escapeHtmlText(post.metaDescription)} -->`,
    `  <h1>${escapeHtmlText(preview.fullTitle)}</h1>`,
    `  <p>${escapeHtmlText(preview.introParagraph)}</p>`,
    `  <h2>${escapeHtmlText(preview.leadSection.heading)}</h2>`,
    `  <p>${escapeHtmlText(preview.leadSection.summary)}</p>`,
    `  <aside>`,
    `    <h3>${escapeHtmlText(preview.benchmarksTitle)}</h3>`,
    `    <ul>`,
    benchmarkHtml,
    `    </ul>`,
    `  </aside>`,
    `  <h2>${escapeHtmlText(preview.closingSection.heading)}</h2>`,
    `  <p>${escapeHtmlText(preview.closingSection.summary)}</p>`,
    `</article>`,
  ].join('\n');
}

export function publishSeoPostById(
  posts: readonly SeoBlogPost[],
  id: string,
): SeoBlogPost[] {
  return posts.map((post) => (post.id === id ? { ...post, posted: true } : post));
}

export function publishAllSeoPosts(posts: readonly SeoBlogPost[]): {
  posts: SeoBlogPost[];
  publishedCount: number;
} {
  let publishedCount = 0;
  const nextPosts = posts.map((post) => {
    if (post.posted) return post;
    publishedCount += 1;
    return { ...post, posted: true };
  });
  return { posts: nextPosts, publishedCount };
}

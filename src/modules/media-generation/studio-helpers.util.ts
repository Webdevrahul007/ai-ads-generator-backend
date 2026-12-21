import { randomBytes } from 'node:crypto';
import { validateExternalUrl, validateExternalUrlSyntax } from '../../common/security/ssrf.util';
import type { ImageGenMode, JobType } from '../../database/entities/media-generation.entities';

export interface ProductPromptContext {
  name?: string | null;
  brand?: string | null;
  description?: string | null;
  priceDisplay?: string | null;
  imageUrl?: string | null;
  productUrl?: string | null;
}

export interface SvgCanvasLayer {
  id: string;
  type: 'text' | 'rect' | 'circle' | 'badge' | 'image';
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string;
  borderRadius?: number;
  rotation?: number;
  opacity?: number;
  visible?: boolean;
  zIndex?: number;
  imageUrl?: string;
}

export interface VariantBlueprint {
  variantIndex: number;
  angleKey: 'direct_hook' | 'social_proof' | 'product_focus' | 'urgency_cta';
  title: string;
  hookQuote: string;
  scriptText: string;
  prompt: string;
  ctaLabel: string;
}

export function parseAspectRatioDimensions(
  ratio: string,
  baseSize = 1024,
): { width: number; height: number } {
  switch (ratio) {
    case '9:16':
      return { width: Math.round(baseSize * 0.75), height: Math.round(baseSize * 1.333) };
    case '16:9':
      return { width: Math.round(baseSize * 1.333), height: Math.round(baseSize * 0.75) };
    case '4:5':
      return { width: Math.round(baseSize * 0.875), height: Math.round(baseSize * 1.09375) };
    case '2:3':
      return { width: Math.round(baseSize * 0.8), height: Math.round(baseSize * 1.2) };
    case '1:1':
    default:
      return { width: baseSize, height: baseSize };
  }
}

export function calculateGenerationCreditCost(
  jobType: JobType,
  opts: {
    imageMode?: ImageGenMode;
    count?: number;
    durationSec?: number;
    resolution?: '360p' | '720p' | '1080p' | '4k';
    variantCount?: number;
  } = {},
): number {
  switch (jobType) {
    case 'image': {
      const count = Math.max(1, Math.min(4, opts.count ?? 1));
      if (count >= 4) return 6;
      if (opts.imageMode === 'remix') return 2 * count;
      return 2 * count;
    }
    case 'video': {
      const duration = opts.durationSec ?? 15;
      const base = duration <= 6 ? 8 : duration <= 15 ? 12 : 20;
      return opts.resolution === '4k' ? Math.ceil(base * 1.5) : base;
    }
    case 'ugc': {
      const variants = Math.max(1, opts.variantCount ?? 1);
      return 10 * variants;
    }
    case 'render': {
      const variants = Math.max(1, opts.variantCount ?? 1);
      return 4 * variants;
    }
    case 'seo_blog':
      return 3;
    default:
      return 2;
  }
}

export function isLikelyVideoMediaUrl(url: string): boolean {
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    return /\.(mp4|mov|webm|m4v|avi|mkv)$/.test(pathname);
  } catch {
    return /\.(mp4|mov|webm|m4v|avi|mkv)(\?|#|$)/i.test(url);
  }
}

export function isLikelyImageMediaUrl(url?: string | null): boolean {
  const trimmed = url?.trim();
  if (!trimmed) return false;
  return !isLikelyVideoMediaUrl(trimmed);
}

export async function resolveSafeHttpsUrlOrNull(raw?: string | null): Promise<string | null> {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    return (await validateExternalUrl(trimmed, { httpsOnly: true })).toString();
  } catch {
    return null;
  }
}

export function buildProductBrief(
  product: ProductPromptContext,
  customBrief?: string | null,
  maxLength = 2000,
): string {
  const trimmedCustom = customBrief?.trim();
  if (trimmedCustom) {
    return appendProductContextToPrompt(trimmedCustom, product, maxLength);
  }

  const parts: string[] = [];
  const name = product.name?.trim();
  const brand = product.brand?.trim();
  if (name && brand && !name.toLowerCase().includes(brand.toLowerCase())) {
    parts.push(`Promote ${name} by ${brand}`);
  } else if (name) {
    parts.push(`Promote ${name}`);
  } else if (brand) {
    parts.push(`Promote ${brand}`);
  } else {
    parts.push('Promote this product');
  }

  const price = product.priceDisplay?.trim();
  if (price && price !== '$0.00') {
    parts.push(`(${price})`);
  }

  const desc = product.description?.replace(/\s+/g, ' ').trim();
  if (desc) {
    parts.push(`— ${desc.slice(0, 280)}`);
  }

  return parts.join(' ').slice(0, maxLength);
}

export function appendProductContextToPrompt(
  baseText: string,
  product: ProductPromptContext | null | undefined,
  maxLength = 2000,
): string {
  const trimmed = baseText.trim();
  if (!product) return trimmed.slice(0, maxLength);

  const lower = trimmed.toLowerCase();
  const additions: string[] = [];

  const name = product.name?.trim();
  const brand = product.brand?.trim();
  if (name && !lower.includes(name.toLowerCase())) {
    const label =
      brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name} by ${brand}` : name;
    additions.push(`Product: ${label}`);
  } else if (brand && !lower.includes(brand.toLowerCase())) {
    additions.push(`Brand: ${brand}`);
  }

  const price = product.priceDisplay?.trim();
  if (price && price !== '$0.00' && !lower.includes(price.toLowerCase())) {
    additions.push(`Price: ${price}`);
  }

  const desc = product.description?.replace(/\s+/g, ' ').trim();
  if (desc && !lower.includes(desc.slice(0, 40).toLowerCase())) {
    additions.push(`Details: ${desc.slice(0, 180)}`);
  }

  if (!additions.length) {
    return trimmed.slice(0, maxLength);
  }

  const suffix = ` | ${additions.join('. ')}`;
  if (trimmed.length >= maxLength) return trimmed.slice(0, maxLength);
  return `${trimmed}${suffix}`.slice(0, maxLength);
}

export interface VariantStyleBlueprint {
  strategy: 'same_style' | 'counter';
  pitchAngle?: string | null;
  tone?: string | null;
  visualStyle?: string | null;
  pacing?: string | null;
  ctaLabel?: string | null;
  hookPattern?: string | null;
  scriptCadence?: string | null;
}

export function buildFourVariantSpecs(input: {
  productName?: string;
  productDescription?: string | null;
  brandName?: string;
  basePromptOrScript: string;
  voiceTone?: string;
  styleBlueprint?: VariantStyleBlueprint | null;
}): VariantBlueprint[] {
  const subject = input.productName?.trim() || input.brandName?.trim() || 'this product';
  const core = appendProductContextToPrompt(input.basePromptOrScript, {
    name: input.productName,
    description: input.productDescription,
  });
  const bp = input.styleBlueprint;

  if (bp?.strategy === 'same_style') {
    const tone = bp.tone?.trim() || input.voiceTone?.trim() || 'authentic creator-led';
    const visualStyle =
      bp.visualStyle?.trim() || 'native social framing, crisp daylight, bold readable captions';
    const pacing = bp.pacing?.trim() || 'snappy opening beat with clear mid-ad proof';
    const pitchAngle = bp.pitchAngle?.trim() || 'problem-to-payoff pitch';
    const cta = bp.ctaLabel?.trim() || 'Shop Now';
    const hookLead = bp.hookPattern?.trim();
    const styleDirective = [
      `Match pitch style: ${pitchAngle}`,
      `Tone: ${tone}`,
      `Visual style: ${visualStyle}`,
      `Pacing: ${pacing}`,
      ...(hookLead ? [`Hook cadence reference: ${hookLead}`] : []),
    ].join('. ');
    const spokenLead = `If you want ${subject} without the usual hassle, listen up.`;

    return [
      {
        variantIndex: 0,
        angleKey: 'direct_hook',
        title: 'Variant A — Hook Mirror',
        hookQuote: `Here's the exact reason people can't stop talking about ${subject}.`,
        scriptText: `${spokenLead} ${core} ${cta} today to try ${subject} for yourself.`,
        prompt: `${core}. ${styleDirective}. Mirror the opening composition, framing, and immediate visual hook while featuring ${subject}.`,
        ctaLabel: cta,
      },
      {
        variantIndex: 1,
        angleKey: 'social_proof',
        title: 'Variant B — Pitch & Tone Match',
        hookQuote: `If you've been eyeing ${subject}, watch this quick breakdown.`,
        scriptText: `Real talk on ${subject}—${core} It fits right into your routine without the hassle. ${cta} while it's in stock.`,
        prompt: `${core}. ${styleDirective}. Keep the same ${tone} energy and relatable social-proof presentation showcasing ${subject} in action.`,
        ctaLabel: cta,
      },
      {
        variantIndex: 2,
        angleKey: 'product_focus',
        title: 'Variant C — Visual Pacing Match',
        hookQuote: `Watch how fast ${subject} makes the difference.`,
        scriptText: `Let me break down ${subject} step by step. ${core} Simple, fast, and built to perform. Tap ${cta} to learn more.`,
        prompt: `${core}. ${styleDirective}. Recreate the same visual rhythm and shot hierarchy highlighting ${subject}'s standout details.`,
        ctaLabel: cta,
      },
      {
        variantIndex: 3,
        angleKey: 'urgency_cta',
        title: 'Variant D — Offer & CTA Mirror',
        hookQuote: `Ready to upgrade with ${subject}? Don't miss this.`,
        scriptText: `Quick reminder before you scroll past—${subject} is the upgrade you've been looking for. ${core} ${cta} right now.`,
        prompt: `${core}. ${styleDirective}. Clean high-converting closing frame with negative space for bold "${cta}" overlay featuring ${subject}.`,
        ctaLabel: cta,
      },
    ];
  }

  const counterStyleHint = bp
    ? [
        bp.tone?.trim() ? `Tone: ${bp.tone.trim()}` : '',
        bp.visualStyle?.trim() ? `Visual style: ${bp.visualStyle.trim()}` : '',
        bp.pacing?.trim() ? `Pacing: ${bp.pacing.trim()}` : '',
      ]
        .filter(Boolean)
        .join('. ')
    : '';
  const suffix = counterStyleHint ? ` ${counterStyleHint}.` : '';
  const defaultCta = bp?.ctaLabel?.trim();

  return [
    {
      variantIndex: 0,
      angleKey: 'direct_hook',
      title: 'Variant A — Problem-Solution Hook',
      hookQuote: `Stop scrolling if you haven't tried ${subject} yet.`,
      scriptText: `Stop scrolling—if you still struggle without ${subject}, watch this. ${core} Grab yours today before stock runs out.`,
      prompt: `${core}.${suffix} Bold direct-response opening frame, crisp studio contrast, scroll-stopping focal subject.`,
      ctaLabel: defaultCta || 'Shop Now',
    },
    {
      variantIndex: 1,
      angleKey: 'social_proof',
      title: 'Variant B — Social Proof & Reviews',
      hookQuote: `Why thousands switched to ${subject} this month.`,
      scriptText: `Everyone kept asking why we switched to ${subject}. Here is the honest breakdown: ${core}. See why customers rate it 5 stars.`,
      prompt: `${core}.${suffix} Authentic creator testimonial aesthetic, warm natural daylight, relatable lifestyle setting.`,
      ctaLabel: defaultCta || 'See Reviews',
    },
    {
      variantIndex: 2,
      angleKey: 'product_focus',
      title: 'Variant C — Feature & Detail Demo',
      hookQuote: `3 reasons ${subject} outperforms everything else.`,
      scriptText: `Let me show you the three details that make ${subject} stand out: ${core}. Tap below to explore full specs.`,
      prompt: `${core}.${suffix} Macro close-up showcase highlighting texture, craftsmanship, and clean editorial lighting.`,
      ctaLabel: defaultCta || 'Learn More',
    },
    {
      variantIndex: 3,
      angleKey: 'urgency_cta',
      title: 'Variant D — Offer & Urgency CTA',
      hookQuote: `Limited drop: upgrade with ${subject} today.`,
      scriptText: `Quick heads up—our best offer on ${subject} is live right now. ${core}. Click the link before this batch sells out.`,
      prompt: `${core}.${suffix} High-energy commercial lighting with clean negative space for bold offer badge and CTA overlay.`,
      ctaLabel: defaultCta || 'Claim Offer',
    },
  ];
}

const SAFE_LAYER_TYPES = new Set(['text', 'rect', 'circle', 'badge', 'image']);

export function sanitizeSvgCanvasLayers(rawLayers: unknown[]): SvgCanvasLayer[] {
  const cleaned: SvgCanvasLayer[] = [];

  for (let i = 0; i < Math.min(rawLayers.length, 60); i += 1) {
    const raw = rawLayers[i];
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;

    const type = typeof item.type === 'string' && SAFE_LAYER_TYPES.has(item.type) ? item.type : 'text';
    const safeUrl = sanitizeSafeLayerImageUrl(item.imageUrl);

    cleaned.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 64) : `layer-${i + 1}`,
      type: type as SvgCanvasLayer['type'],
      x: toFiniteNumber(item.x, 0, -5000, 5000),
      y: toFiniteNumber(item.y, 0, -5000, 5000),
      width: toFiniteNumber(item.width, 200, 1, 5000),
      height: toFiniteNumber(item.height, 80, 1, 5000),
      ...(typeof item.text === 'string' ? { text: item.text.replace(/\0/g, '').slice(0, 500) } : {}),
      ...(typeof item.fill === 'string' ? { fill: sanitizeCssColor(item.fill, '#141414') } : {}),
      ...(typeof item.stroke === 'string'
        ? { stroke: sanitizeCssColor(item.stroke, 'transparent') }
        : {}),
      ...(item.strokeWidth !== undefined
        ? { strokeWidth: toFiniteNumber(item.strokeWidth, 0, 0, 64) }
        : {}),
      ...(item.fontSize !== undefined
        ? { fontSize: toFiniteNumber(item.fontSize, 24, 6, 300) }
        : {}),
      ...(typeof item.fontFamily === 'string'
        ? { fontFamily: item.fontFamily.replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 64) }
        : {}),
      ...(typeof item.fontWeight === 'string'
        ? { fontWeight: item.fontWeight.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16) }
        : {}),
      ...(item.borderRadius !== undefined
        ? { borderRadius: toFiniteNumber(item.borderRadius, 0, 0, 500) }
        : {}),
      ...(item.rotation !== undefined
        ? { rotation: toFiniteNumber(item.rotation, 0, -360, 360) }
        : {}),
      ...(item.opacity !== undefined
        ? { opacity: toFiniteNumber(item.opacity, 1, 0, 1) }
        : {}),
      visible: item.visible !== false,
      zIndex: toFiniteNumber(item.zIndex, i, 0, 1000),
      ...(safeUrl ? { imageUrl: safeUrl } : {}),
    });
  }

  return cleaned;
}

export function buildDefaultShotstackTimeline(params: {
  sourceMediaUrl: string;
  headline: string;
  ctaLabel: string;
  primaryColor?: string;
  secondaryColor?: string;
  durationSec?: number;
}): Record<string, unknown> {
  const duration = Math.max(3, Math.min(60, params.durationSec ?? 6));
  const bg = sanitizeCssColor(params.primaryColor ?? '#141414', '#141414');
  const accent = sanitizeCssColor(params.secondaryColor ?? '#EB6308', '#EB6308');

  return {
    background: bg,
    tracks: [
      {
        clips: [
          {
            asset: {
              type: 'html',
              html: `<div style="font-family: sans-serif; color: #ffffff; background: ${accent}; padding: 12px 24px; border-radius: 8px; font-weight: 700;">${escapeHtmlText(params.headline.slice(0, 90))}</div>`,
              width: 900,
              height: 180,
            },
            start: 0.3,
            length: Math.max(2, duration - 1.5),
            position: 'top',
            offset: { y: -0.08 },
          },
          {
            asset: {
              type: 'html',
              html: `<div style="font-family: sans-serif; color: #ffffff; background: #141414; padding: 10px 26px; border-radius: 999px; font-weight: 700;">${escapeHtmlText(params.ctaLabel.slice(0, 32))}</div>`,
              width: 420,
              height: 90,
            },
            start: Math.max(0.5, duration - 2.5),
            length: 2.5,
            position: 'bottom',
            offset: { y: 0.1 },
          },
        ],
      },
      {
        clips: [
          {
            asset: {
              type: /\.(png|jpg|jpeg|webp)$/i.test(params.sourceMediaUrl) ? 'image' : 'video',
              src: params.sourceMediaUrl,
            },
            start: 0,
            length: duration,
            fit: 'cover',
          },
        ],
      },
    ],
  };
}

export function buildShareSlug(): string {
  return randomBytes(6).toString('base64url');
}

function toFiniteNumber(val: unknown, fallback: number, min: number, max: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function sanitizeCssColor(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed) || trimmed === 'transparent') {
    return trimmed;
  }
  return fallback;
}

function sanitizeSafeLayerImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) return undefined;
  try {
    const parsed = validateExternalUrlSyntax(trimmed, { httpsOnly: true });
    return parsed.toString().slice(0, 1024);
  } catch {
    return undefined;
  }
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

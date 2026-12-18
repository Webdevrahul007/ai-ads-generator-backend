import { validateExternalUrlSyntax } from '../../common/security/ssrf.util';

export interface ExtractedBrandMetadata {
  name: string;
  domain: string;
  tagline: string;
  description: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
}

export interface ExtractedProductMetadata {
  name: string;
  brand: string;
  description: string;
  priceCents: number;
  priceDisplay: string;
  currency: string;
  imageUrl: string | null;
}

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function readMetaContent(html: string, attrName: string, attrValue: string): string | null {
  const escapedVal = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patternA = new RegExp(
    `<meta[^>]*${attrName}=["']${escapedVal}["'][^>]*content=["']([^"']*)["'][^>]*>`,
    'i',
  );
  const patternB = new RegExp(
    `<meta[^>]*content=["']([^"']*)["'][^>]*${attrName}=["']${escapedVal}["'][^>]*>`,
    'i',
  );
  const match = html.match(patternA) ?? html.match(patternB);
  return match?.[1] ? decodeHtmlEntities(match[1]) : null;
}

function resolveMaybeRelativeUrl(candidate: string | null, baseUrl: string): string | null {
  if (!candidate) return null;
  try {
    const resolved = new URL(candidate, baseUrl);
    return validateExternalUrlSyntax(resolved.toString(), { httpsOnly: true }).toString();
  } catch {
    return null;
  }
}

export function extractBrandMetadataFromHtml(html: string, pageUrl: string): ExtractedBrandMetadata {
  const parsedUrl = new URL(pageUrl);
  const domain = parsedUrl.hostname.replace(/^www\./i, '');

  const ogSiteName = readMetaContent(html, 'property', 'og:site_name');
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = titleMatch?.[1] ? decodeHtmlEntities(titleMatch[1]) : '';
  const fallbackName = domain.split('.')[0] || 'Brand';
  const name = (ogSiteName || rawTitle.split(/[|\-–·]/)[0]?.trim() || fallbackName).slice(0, 160);

  const description = (
    readMetaContent(html, 'property', 'og:description') ||
    readMetaContent(html, 'name', 'description') ||
    rawTitle ||
    `${name} brand workspace`
  ).slice(0, 1000);

  const ogImage = readMetaContent(html, 'property', 'og:image');
  const iconMatch = html.match(
    /<link[^>]*rel=["'][^"']*icon[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>/i,
  );
  const logoUrl = resolveMaybeRelativeUrl(ogImage ?? iconMatch?.[1] ?? null, pageUrl);

  const themeColor = readMetaContent(html, 'name', 'theme-color');
  const hexMatch = themeColor?.match(/^#([0-9a-fA-F]{6})$/);
  const primaryColor = hexMatch ? `#${hexMatch[1].toUpperCase()}` : '#141414';

  return {
    name,
    domain,
    tagline: (rawTitle || description).slice(0, 255),
    description,
    logoUrl,
    primaryColor,
    secondaryColor: '#EB6308',
  };
}

export function extractProductMetadataFromHtml(
  html: string,
  pageUrl: string,
): ExtractedProductMetadata {
  const parsedUrl = new URL(pageUrl);
  const domain = parsedUrl.hostname.replace(/^www\./i, '');

  const ogTitle = readMetaContent(html, 'property', 'og:title');
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const name = (ogTitle || (titleMatch?.[1] ? decodeHtmlEntities(titleMatch[1]) : 'Imported Product')).slice(
    0,
    200,
  );

  const brand = (
    readMetaContent(html, 'property', 'og:site_name') ||
    readMetaContent(html, 'property', 'product:brand') ||
    domain.split('.')[0] ||
    'Store'
  ).slice(0, 160);

  const description = (
    readMetaContent(html, 'property', 'og:description') ||
    readMetaContent(html, 'name', 'description') ||
    ''
  ).slice(0, 2000);

  const rawPrice =
    readMetaContent(html, 'property', 'product:price:amount') ??
    readMetaContent(html, 'property', 'og:price:amount') ??
    '0';
  const currency = (
    readMetaContent(html, 'property', 'product:price:currency') ??
    readMetaContent(html, 'property', 'og:price:currency') ??
    'USD'
  )
    .toUpperCase()
    .slice(0, 8);

  const numericPrice = Number.parseFloat(rawPrice.replace(/[^0-9.]/g, ''));
  const priceCents = Number.isFinite(numericPrice) ? Math.round(numericPrice * 100) : 0;
  const priceDisplay =
    priceCents > 0
      ? `${currency === 'USD' ? '$' : `${currency} `}${(priceCents / 100).toFixed(2).replace(/\.00$/, '')}`
      : '$0';

  const ogImage = readMetaContent(html, 'property', 'og:image');
  const imageUrl = resolveMaybeRelativeUrl(ogImage, pageUrl);

  return {
    name,
    brand,
    description,
    priceCents,
    priceDisplay,
    currency,
    imageUrl,
  };
}

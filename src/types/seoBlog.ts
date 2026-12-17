export type SeoWritingTone = 'Editorial' | 'How-To Guide' | 'Comparison';

export type SeoWordCountOption = '1,200 words' | '2,000 words' | '800 words';

export type SeoSearchIntent = 'Commercial' | 'Informational';

export type SeoWordBadgeTone = 'yellow' | 'blue';

export interface SeoBlogSectionOutline {
  heading: string;
  summary: string;
}

export interface SeoBenchmarkMetric {
  label: string;
  value: string;
}

export interface SeoBlogPost {
  id: string;
  brand: string;
  keyword: string;
  title: string;
  fullTitle?: string;
  slug?: string;
  readTimeLabel?: string;
  categoryLabel?: string;
  author?: string;
  publishedDate?: string;
  summary: string;
  wordCountLabel: string;
  wordBadgeTone: SeoWordBadgeTone;
  seoScore: number;
  image: string;
  imageAlt: string;
  posted: boolean;
  tone: SeoWritingTone;
  searchIntent: SeoSearchIntent;
  metaDescription: string;
  introParagraph?: string;
  benchmarksTitle?: string;
  benchmarks?: SeoBenchmarkMetric[];
  outline: SeoBlogSectionOutline[];
  sourceUrl?: string;
}

export interface ResolvedSeoArticlePreview {
  fullTitle: string;
  slug: string;
  readTimeLabel: string;
  categoryLabel: string;
  author: string;
  publishedDate: string;
  introParagraph: string;
  leadSection: SeoBlogSectionOutline;
  closingSection: SeoBlogSectionOutline;
  benchmarksTitle: string;
  benchmarks: SeoBenchmarkMetric[];
}

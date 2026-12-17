import { toShortVideoDuration } from './adFormatters';

export interface ImageDeckSummaryInput {
  model: string;
  ratio: string;
  brand: string;
}

export interface VideoDeckSummaryInput {
  resolution: string;
  duration: string;
  ratio: string;
  brand: string;
}

export interface UgcDeckSummaryInput {
  mode: 'text' | 'audio';
  actorName: string;
  ratio: string;
  brand: string;
}

export interface SeoDeckSummaryInput {
  tone: string;
  wordCount: string;
  brand: string;
}

export function formatImageDeckSummary({ model, ratio, brand }: ImageDeckSummaryInput): string {
  return `${model} · ${ratio} · ${brand}`;
}

export function formatVideoDeckSummary({
  resolution,
  duration,
  ratio,
  brand,
}: VideoDeckSummaryInput): string {
  const shortDuration = toShortVideoDuration(duration);
  return `${resolution} · ${shortDuration} · ${ratio} · ${brand}`;
}

export function formatUgcDeckSummary({
  mode,
  actorName,
  ratio,
  brand,
}: UgcDeckSummaryInput): string {
  if (mode === 'audio') {
    return `Audio · ${actorName} · ${ratio}`;
  }
  return `${actorName} · ${ratio} · ${brand}`;
}

export function formatSeoDeckSummary({ tone, wordCount, brand }: SeoDeckSummaryInput): string {
  return `${tone} · ${wordCount} · ${brand}`;
}

export function formatMobileDeckCountLabel(
  prefix: string,
  count: number,
  singular: string,
  plural: string,
): string {
  return `${prefix} · ${count} ${count === 1 ? singular : plural}`;
}

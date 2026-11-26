import type { StockEntry } from './types';

/** Trims and collapses internal whitespace. Empty strings become undefined. */
export function cleanText(value: string | undefined | null): string | undefined {
  if (value == null) return undefined;
  const cleaned = value.trim().replace(/\s+/g, ' ');
  return cleaned === '' ? undefined : cleaned;
}

/** Case-insensitive comparison key for a text field. */
export function textKey(value: string | undefined | null): string {
  return cleanText(value)?.toLocaleLowerCase() ?? '';
}

type MergeFields = Pick<StockEntry, 'species' | 'variant' | 'stage' | 'batchDate'>;

/** Two entries merge when species, variant, stage and batchDate all match (normalized). */
export function mergeKey(e: MergeFields): string {
  return [textKey(e.species), textKey(e.variant), e.stage, cleanText(e.batchDate) ?? ''].join('|');
}

export function canMerge(a: MergeFields, b: MergeFields): boolean {
  return mergeKey(a) === mergeKey(b);
}

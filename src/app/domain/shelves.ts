import { cleanText } from './normalize';
import type { ID, Shelf, Tank } from './types';

/** Default label for shelf `index` (0 = bottom) in a rack with `count` shelves. */
export function defaultShelfLabel(index: number, count: number): string {
  if (count === 1) return 'Surface';
  if (index === 0) return 'Bottom';
  if (index === count - 1) return 'Top';
  if (count === 3) return 'Middle';
  return `Shelf ${index + 1}`;
}

export function defaultShelfLabels(count: number): string[] {
  return Array.from({ length: count }, (_, i) => defaultShelfLabel(i, count));
}

export interface ShelfEdit {
  label: string;
  clearanceCm?: number | null;
}

/**
 * Builds the shelf list from form edits (bottom first). Existing shelves keep their ids by
 * position, so tanks stay on the same physical shelf. Extra edits get new ids.
 */
export function applyShelfEdits(
  existing: readonly Shelf[],
  edits: readonly ShelfEdit[],
  newId: () => ID,
): Shelf[] {
  return edits.map((edit, i) => {
    const shelf: Shelf = {
      id: existing[i]?.id ?? newId(),
      label: cleanText(edit.label) ?? defaultShelfLabel(i, edits.length),
    };
    if (edit.clearanceCm != null && edit.clearanceCm > 0) shelf.clearanceCm = edit.clearanceCm;
    return shelf;
  });
}

/** Shelves that would be removed by reducing `existing` to `count`, and still hold tanks. */
export function occupiedRemovedShelves(
  existing: readonly Shelf[],
  count: number,
  tanks: readonly Pick<Tank, 'shelfId'>[],
): Shelf[] {
  return existing.slice(count).filter((s) => tanks.some((t) => t.shelfId === s.id));
}

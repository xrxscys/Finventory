import { tanksOnShelf } from './layout';
import type { ID, Tank } from './types';

export type TankPlacement = Pick<Tank, 'id' | 'shelfId' | 'order' | 'name'>;
export type PlacementChange = Pick<Tank, 'id' | 'shelfId' | 'order'>;

/** Order value for a tank appended to the right end of a shelf. */
export function nextOrder(tanks: readonly TankPlacement[], shelfId: ID): number {
  return tanks.reduce((max, t) => (t.shelfId === shelfId ? Math.max(max, t.order + 1) : max), 0);
}

/**
 * Moves a tank to `toIndex` on `toShelfId` (index counted without the moved tank).
 * Renumbers the affected shelves 0..n-1 and returns only placements that changed.
 */
export function moveTank(
  tanks: readonly TankPlacement[],
  tankId: ID,
  toShelfId: ID,
  toIndex: number,
): PlacementChange[] {
  const moving = tanks.find((t) => t.id === tankId);
  if (!moving) return [];

  const fromShelfId = moving.shelfId;
  const dest = tanksOnShelf(tanks, toShelfId).filter((t) => t.id !== tankId);
  const index = Math.max(0, Math.min(toIndex, dest.length));
  dest.splice(index, 0, moving);

  const next = new Map<ID, PlacementChange>();
  dest.forEach((t, order) => next.set(t.id, { id: t.id, shelfId: toShelfId, order }));
  if (fromShelfId !== toShelfId) {
    tanksOnShelf(tanks, fromShelfId)
      .filter((t) => t.id !== tankId)
      .forEach((t, order) => next.set(t.id, { id: t.id, shelfId: fromShelfId, order }));
  }

  const before = new Map(tanks.map((t) => [t.id, t]));
  return [...next.values()].filter((p) => {
    const old = before.get(p.id);
    return !old || old.shelfId !== p.shelfId || old.order !== p.order;
  });
}

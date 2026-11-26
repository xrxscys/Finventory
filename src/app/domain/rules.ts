import type { ID, Shelf, StockEntry, Tank } from './types';
import { occupiedRemovedShelves } from './shelves';

// Delete and edit rules. Each returns a message to show the user, or null when allowed.

const hasStock = (stock: readonly Pick<StockEntry, 'tankId' | 'count'>[], tankIds: ReadonlySet<ID>) =>
  stock.some((e) => tankIds.has(e.tankId) && e.count > 0);

export function tankDeleteBlocker(
  tankId: ID,
  stock: readonly Pick<StockEntry, 'tankId' | 'count'>[],
): string | null {
  return hasStock(stock, new Set([tankId])) ? 'Move or remove the fish first.' : null;
}

export function rackDeleteBlocker(
  rackId: ID,
  tanks: readonly Pick<Tank, 'id' | 'rackId'>[],
  stock: readonly Pick<StockEntry, 'tankId' | 'count'>[],
): string | null {
  const ids = new Set(tanks.filter((t) => t.rackId === rackId).map((t) => t.id));
  return hasStock(stock, ids) ? 'Some tanks on this rack still have fish. Move them first.' : null;
}

export function shelfCountBlocker(
  existing: readonly Shelf[],
  count: number,
  tanks: readonly Pick<Tank, 'shelfId'>[],
): string | null {
  const blocked = occupiedRemovedShelves(existing, count, tanks);
  if (blocked.length === 0) return null;
  const names = blocked.map((s) => `"${s.label}"`).join(', ');
  return `Move the tanks off ${names} before removing ${blocked.length === 1 ? 'it' : 'them'}.`;
}

/** Next free name like "Rack A", "Rack B" … then "Rack AA". */
export function nextLetterName(prefix: string, names: readonly string[]): string {
  const used = new Set(names.map((n) => n.trim().toLocaleLowerCase()));
  for (let i = 0; ; i++) {
    const name = `${prefix} ${letters(i)}`;
    if (!used.has(name.toLocaleLowerCase())) return name;
  }
}

/** Next free name like "Tank 1", "Tank 2" … */
export function nextNumberName(prefix: string, names: readonly string[]): string {
  const used = new Set(names.map((n) => n.trim().toLocaleLowerCase()));
  for (let i = 1; ; i++) {
    const name = `${prefix} ${i}`;
    if (!used.has(name.toLocaleLowerCase())) return name;
  }
}

function letters(i: number): string {
  let s = '';
  let n = i;
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

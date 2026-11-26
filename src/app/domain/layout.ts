import type { ID, Rack, Tank } from './types';

// Front-view layout math. Everything is in cm; y grows downward from the top of the rack.
// Components only draw what this returns, so a native port can reuse the same numbers.

export interface FrontLayoutOptions {
  /** Minimum band height for an empty shelf without clearance. */
  minBandCm: number;
  /** Space kept above the tallest tank when clearance isn't set. */
  headroomCm: number;
  /** Thickness of a shelf bar. */
  barCm: number;
}

export const DEFAULT_FRONT_LAYOUT: FrontLayoutOptions = { minBandCm: 30, headroomCm: 8, barCm: 3 };

export interface TankBox {
  tankId: ID;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Taller than the shelf clearance. */
  tooTall: boolean;
  /** Extends past the rack's right edge. */
  overflowing: boolean;
}

export interface ShelfBand {
  shelfId: ID;
  index: number;
  label: string;
  /** Top of the band (free space above the bar). */
  y: number;
  bandHeight: number;
  /** Top edge of the shelf bar; tanks stand on this line. */
  barY: number;
  clearanceCm?: number;
  totalLengthCm: number;
  tanks: TankBox[];
}

export type LayoutWarning =
  | { kind: 'shelf-overflow'; shelfId: ID; excessCm: number }
  | { kind: 'tank-too-tall'; shelfId: ID; tankId: ID; excessCm: number };

export interface FrontLayout {
  rackWidthCm: number;
  /** Max of rack width and the longest shelf, so overflowing tanks stay visible. */
  widthCm: number;
  heightCm: number;
  barCm: number;
  /** Ordered bottom shelf first (same as rack.shelves). */
  shelves: ShelfBand[];
  warnings: LayoutWarning[];
}

/** Tanks on one shelf in left-to-right order. Ties break on name, then id, for stable output. */
export function tanksOnShelf<T extends Pick<Tank, 'id' | 'shelfId' | 'order' | 'name'>>(
  tanks: readonly T[],
  shelfId: ID,
): T[] {
  return tanks
    .filter((t) => t.shelfId === shelfId)
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export function frontLayout(
  rack: Pick<Rack, 'widthCm' | 'shelves'>,
  tanks: readonly Tank[],
  opts: FrontLayoutOptions = DEFAULT_FRONT_LAYOUT,
): FrontLayout {
  const warnings: LayoutWarning[] = [];
  const bands: ShelfBand[] = new Array<ShelfBand>(rack.shelves.length);
  let cursor = 0;
  let widthCm = rack.widthCm;

  // Walk from the top shelf down so y accumulates naturally.
  for (let index = rack.shelves.length - 1; index >= 0; index--) {
    const shelf = rack.shelves[index];
    const onShelf = tanksOnShelf(tanks, shelf.id);
    const tallest = onShelf.reduce((m, t) => Math.max(m, t.heightCm), 0);
    // With clearance set, the band is the real clearance (grown only to fit a too-tall tank).
    const bandHeight =
      shelf.clearanceCm != null
        ? Math.max(shelf.clearanceCm, tallest)
        : Math.max(tallest > 0 ? tallest + opts.headroomCm : 0, opts.minBandCm);
    const y = cursor;
    const barY = y + bandHeight;
    cursor = barY + opts.barCm;

    let x = 0;
    const boxes: TankBox[] = onShelf.map((t) => {
      const tooTall = shelf.clearanceCm != null && t.heightCm > shelf.clearanceCm;
      if (tooTall) {
        warnings.push({
          kind: 'tank-too-tall',
          shelfId: shelf.id,
          tankId: t.id,
          excessCm: t.heightCm - (shelf.clearanceCm ?? 0),
        });
      }
      const box: TankBox = {
        tankId: t.id,
        x,
        y: barY - t.heightCm,
        w: t.lengthCm,
        h: t.heightCm,
        tooTall,
        overflowing: x + t.lengthCm > rack.widthCm,
      };
      x += t.lengthCm;
      return box;
    });

    if (x > rack.widthCm) {
      warnings.push({ kind: 'shelf-overflow', shelfId: shelf.id, excessCm: x - rack.widthCm });
    }
    widthCm = Math.max(widthCm, x);

    bands[index] = {
      shelfId: shelf.id,
      index,
      label: shelf.label,
      y,
      bandHeight,
      barY,
      clearanceCm: shelf.clearanceCm,
      totalLengthCm: x,
      tanks: boxes,
    };
  }

  return {
    rackWidthCm: rack.widthCm,
    widthCm,
    heightCm: cursor,
    barCm: opts.barCm,
    shelves: bands,
    warnings,
  };
}

/** Which shelf a point at height `yCm` belongs to (nearest band if outside). */
export function shelfAtY(layout: FrontLayout, yCm: number): ShelfBand | undefined {
  let best: ShelfBand | undefined;
  let bestDist = Infinity;
  for (const band of layout.shelves) {
    const top = band.y;
    const bottom = band.barY + layout.barCm;
    const dist = yCm < top ? top - yCm : yCm > bottom ? yCm - bottom : 0;
    if (dist < bestDist) {
      best = band;
      bestDist = dist;
    }
  }
  return best;
}

/** Insertion index on a shelf for a point at `xCm`, ignoring the tank being dragged. */
export function insertIndexAtX(band: ShelfBand, xCm: number, draggedTankId: ID): number {
  return band.tanks.filter((b) => b.tankId !== draggedTankId && b.x + b.w / 2 < xCm).length;
}

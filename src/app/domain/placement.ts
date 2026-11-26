import type { Rack, Room } from './types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A rack's floor footprint after rotation (x, y is the top-left of the rotated footprint). */
export function footprint(r: Pick<Rack, 'x' | 'y' | 'widthCm' | 'depthCm' | 'rotation'>): Rect {
  return r.rotation === 90
    ? { x: r.x, y: r.y, w: r.depthCm, h: r.widthCm }
    : { x: r.x, y: r.y, w: r.widthCm, h: r.depthCm };
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/**
 * First free spot for a new rack, scanning the room row by row on a `stepCm` grid.
 * Falls back to the top-left corner when nothing fits.
 */
export function suggestRackPosition(
  room: Pick<Room, 'widthCm' | 'depthCm'>,
  racks: readonly Pick<Rack, 'x' | 'y' | 'widthCm' | 'depthCm' | 'rotation'>[],
  widthCm: number,
  depthCm: number,
  stepCm = 5,
): { x: number; y: number } {
  const taken = racks.map(footprint);
  for (let y = 0; y + depthCm <= room.depthCm; y += stepCm) {
    for (let x = 0; x + widthCm <= room.widthCm; x += stepCm) {
      const candidate = { x, y, w: widthCm, h: depthCm };
      if (!taken.some((t) => overlaps(candidate, t))) return { x, y };
    }
  }
  return { x: 0, y: 0 };
}

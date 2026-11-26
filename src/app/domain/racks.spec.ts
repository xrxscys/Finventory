import { describe, expect, it } from 'vitest';
import { footprint, suggestRackPosition } from './placement';
import {
  nextLetterName,
  nextNumberName,
  rackDeleteBlocker,
  shelfCountBlocker,
  tankDeleteBlocker,
} from './rules';
import { applyShelfEdits, defaultShelfLabels } from './shelves';
import type { Shelf } from './types';

describe('shelves', () => {
  it('labels shelves bottom to top', () => {
    expect(defaultShelfLabels(1)).toEqual(['Surface']);
    expect(defaultShelfLabels(3)).toEqual(['Bottom', 'Middle', 'Top']);
    expect(defaultShelfLabels(4)).toEqual(['Bottom', 'Shelf 2', 'Shelf 3', 'Top']);
  });

  it('keeps existing ids by position and creates new ones', () => {
    const existing: Shelf[] = [{ id: 'a', label: 'Bottom' }];
    let n = 0;
    const result = applyShelfEdits(
      existing,
      [{ label: ' Low ', clearanceCm: 45 }, { label: '', clearanceCm: 0 }],
      () => `new${++n}`,
    );
    expect(result).toEqual([
      { id: 'a', label: 'Low', clearanceCm: 45 },
      { id: 'new1', label: 'Top' },
    ]);
  });
});

describe('rules', () => {
  const shelves: Shelf[] = [
    { id: 's1', label: 'Bottom' },
    { id: 's2', label: 'Middle' },
    { id: 's3', label: 'Top' },
  ];

  it('blocks removing shelves that hold tanks', () => {
    expect(shelfCountBlocker(shelves, 1, [{ shelfId: 's3' }])).toContain('"Top"');
    expect(shelfCountBlocker(shelves, 1, [{ shelfId: 's1' }])).toBeNull();
  });

  it('blocks deleting a tank with fish', () => {
    expect(tankDeleteBlocker('t', [{ tankId: 't', count: 3 }])).not.toBeNull();
    expect(tankDeleteBlocker('t', [{ tankId: 'other', count: 3 }])).toBeNull();
  });

  it('blocks deleting a rack whose tanks have fish', () => {
    const tanks = [{ id: 't', rackId: 'r' }];
    expect(rackDeleteBlocker('r', tanks, [{ tankId: 't', count: 1 }])).not.toBeNull();
    expect(rackDeleteBlocker('r', tanks, [])).toBeNull();
  });

  it('suggests the next free names', () => {
    expect(nextLetterName('Rack', ['Rack A', 'rack b'])).toBe('Rack C');
    expect(nextNumberName('Tank', ['Tank 1', 'Tank 3'])).toBe('Tank 2');
  });
});

describe('placement', () => {
  const room = { widthCm: 300, depthCm: 200 };

  it('swaps width and depth when rotated', () => {
    expect(footprint({ x: 0, y: 0, widthCm: 120, depthCm: 45, rotation: 90 })).toEqual({
      x: 0,
      y: 0,
      w: 45,
      h: 120,
    });
  });

  it('places the first rack in the corner', () => {
    expect(suggestRackPosition(room, [], 120, 45)).toEqual({ x: 0, y: 0 });
  });

  it('places the next rack beside existing ones', () => {
    const racks = [{ x: 0, y: 0, widthCm: 120, depthCm: 45, rotation: 0 as const }];
    expect(suggestRackPosition(room, racks, 120, 45)).toEqual({ x: 120, y: 0 });
  });
});

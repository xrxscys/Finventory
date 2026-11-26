import { describe, expect, it } from 'vitest';
import cases from '../../../spec/fixtures/front-layout.json';
import { frontLayout, insertIndexAtX, shelfAtY } from './layout';
import type { Tank } from './types';

describe('frontLayout (fixtures)', () => {
  for (const c of cases) {
    it(c.name, () => {
      const layout = frontLayout(c.rack, c.tanks as Tank[]);
      expect(layout.widthCm).toBe(c.expected.widthCm);
      expect(layout.heightCm).toBe(c.expected.heightCm);
      expect(layout.warnings).toEqual(c.expected.warnings);
      expect(layout.shelves).toMatchObject(c.expected.shelves);
    });
  }
});

describe('hit testing', () => {
  const c = cases[0];
  const layout = frontLayout(c.rack, c.tanks as Tank[]);

  it('finds the shelf under a point', () => {
    expect(shelfAtY(layout, 10)?.shelfId).toBe('top');
    expect(shelfAtY(layout, 60)?.shelfId).toBe('bottom');
  });

  it('clamps points outside the rack to the nearest shelf', () => {
    expect(shelfAtY(layout, -50)?.shelfId).toBe('top');
    expect(shelfAtY(layout, 500)?.shelfId).toBe('bottom');
  });

  it('computes the insertion index, ignoring the dragged tank', () => {
    const bottom = layout.shelves[0];
    expect(insertIndexAtX(bottom, 10, 't2')).toBe(0);
    expect(insertIndexAtX(bottom, 40, 't2')).toBe(1);
    expect(insertIndexAtX(bottom, 115, 't1')).toBe(1);
  });
});

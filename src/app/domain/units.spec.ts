import { describe, expect, it } from 'vitest';
import cases from '../../../spec/fixtures/units.json';
import { approxWaterLiters, formatLiters, volumeLiters } from './units';

describe('volume (fixtures)', () => {
  for (const c of cases) {
    it(c.name, () => {
      expect(volumeLiters(c.tank)).toBeCloseTo(c.volumeLiters, 6);
      expect(approxWaterLiters(c.tank)).toBeCloseTo(c.approxWaterLiters, 6);
    });
  }
});

describe('formatLiters', () => {
  it('keeps one decimal under 10 L', () => expect(formatLiters(8.64)).toBe('8.6 L'));
  it('rounds to whole liters from 10 L', () => expect(formatLiters(64.8)).toBe('65 L'));
});

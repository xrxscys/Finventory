import { describe, expect, it } from 'vitest';
import cases from '../../../spec/fixtures/merge.json';
import { canMerge, cleanText } from './normalize';
import type { Stage } from './types';

describe('canMerge (fixtures)', () => {
  for (const c of cases) {
    it(c.name, () => {
      const a = { ...c.a, stage: c.a.stage as Stage };
      const b = { ...c.b, stage: c.b.stage as Stage };
      expect(canMerge(a, b)).toBe(c.merge);
    });
  }
});

describe('cleanText', () => {
  it('trims and collapses whitespace', () => expect(cleanText('  Blue   Grass ')).toBe('Blue Grass'));
  it('turns empty into undefined', () => expect(cleanText('   ')).toBeUndefined());
  it('passes undefined through', () => expect(cleanText(undefined)).toBeUndefined());
});

import { describe, expect, it } from 'vitest';
import cases from '../../../spec/fixtures/move-tank.json';
import { moveTank, nextOrder } from './ordering';

describe('moveTank (fixtures)', () => {
  for (const c of cases) {
    it(c.name, () => {
      const result = moveTank(c.tanks, c.move.tankId, c.move.toShelfId, c.move.toIndex);
      const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
      expect([...result].sort(byId)).toEqual([...c.expected].sort(byId));
    });
  }
});

describe('nextOrder', () => {
  const tanks = [
    { id: 'a', shelfId: 's1', order: 0, name: 'A' },
    { id: 'b', shelfId: 's1', order: 4, name: 'B' },
  ];
  it('is one past the highest order on the shelf', () => expect(nextOrder(tanks, 's1')).toBe(5));
  it('is 0 on an empty shelf', () => expect(nextOrder(tanks, 's2')).toBe(0));
});

import { describe, expect, it } from 'vitest';
import { dueItems, review } from './srs';

describe('review', () => {
  it('creates a new item in box 2 after a correct first answer', () => {
    expect(review(undefined, 'g:s', true, '2026-11-30')).toEqual({ itemId: 'g:s', box: 2, dueOn: '2026-12-02' });
  });
  it('creates a new item in box 1 after a wrong first answer', () => {
    expect(review(undefined, 'g:s', false, '2026-11-30')).toEqual({ itemId: 'g:s', box: 1, dueOn: '2026-12-01' });
  });
  it('drops to box 1 on a wrong answer', () => {
    const prev = { itemId: 'g:s', box: 4 as const, dueOn: '2026-11-30' };
    expect(review(prev, 'g:s', false, '2026-11-30').box).toBe(1);
  });
  it('caps at box 5 with a 14 day interval', () => {
    const prev = { itemId: 'g:s', box: 5 as const, dueOn: '2026-11-30' };
    expect(review(prev, 'g:s', true, '2026-11-30')).toEqual({ itemId: 'g:s', box: 5, dueOn: '2026-12-14' });
  });
});

describe('dueItems', () => {
  it('returns due items, weakest box first, then oldest due date, limited', () => {
    const items = {
      a: { itemId: 'a', box: 3 as const, dueOn: '2026-11-28' },
      b: { itemId: 'b', box: 1 as const, dueOn: '2026-11-30' },
      c: { itemId: 'c', box: 1 as const, dueOn: '2026-11-29' },
      d: { itemId: 'd', box: 1 as const, dueOn: '2026-12-05' },
    };
    expect(dueItems(items, '2026-11-30', 2).map((i) => i.itemId)).toEqual(['c', 'b']);
  });
});

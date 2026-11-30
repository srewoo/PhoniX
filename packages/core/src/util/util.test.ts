import { describe, expect, it } from 'vitest';
import { createRng } from './rng';
import { addDays, diffDays, weekStart } from './dates';
import { fixedClock } from './clock';

describe('createRng', () => {
  it('is deterministic for the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
  });
  it('int stays within bounds', () => {
    const rng = createRng(7);
    for (let i = 0; i < 500; i++) {
      const n = rng.int(5);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(5);
    }
  });
  it('shuffle keeps every element and does not mutate input', () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = createRng(1).shuffle(input);
    expect(out.sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it('pick throws on an empty list', () => {
    expect(() => createRng(1).pick([])).toThrow('pick from empty list');
  });
});

describe('dates', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('diffs days', () => {
    expect(diffDays('2026-12-03', '2026-11-30')).toBe(3);
  });
  it('weekStart returns the Monday of the ISO week', () => {
    expect(weekStart('2026-11-30')).toBe('2026-11-30'); // Monday
    expect(weekStart('2026-12-06')).toBe('2026-11-30'); // Sunday
  });
  it('rejects malformed days', () => {
    expect(() => addDays('30-11-2026', 1)).toThrow('Invalid ISO day');
  });
});

describe('fixedClock', () => {
  it('returns the configured day', () => {
    expect(fixedClock('2026-11-30').today()).toBe('2026-11-30');
  });
});

import { describe, expect, it } from 'vitest';
import { garden } from './streak';

describe('garden', () => {
  it('is empty with no play days', () => {
    expect(garden([], '2026-11-30')).toEqual({ plants: 0, run: 0, freezesUsedThisWeek: 0, playedToday: false });
  });
  it('counts a consecutive run including today', () => {
    const g = garden(['2026-11-28', '2026-11-29', '2026-11-30'], '2026-11-30');
    expect(g).toMatchObject({ plants: 3, run: 3, playedToday: true });
  });
  it('keeps the run alive when today is not played yet', () => {
    expect(garden(['2026-11-29'], '2026-11-30').run).toBe(1);
  });
  it('bridges up to two missed days in a week with free freezes', () => {
    // Week of Mon 2026-11-30: played Mon, missed Tue+Wed, played Thu.
    const g = garden(['2026-11-30', '2026-12-03'], '2026-12-03');
    expect(g).toMatchObject({ run: 2, freezesUsedThisWeek: 2 });
  });
  it('ends the run when a third day in the same week is missed', () => {
    const g = garden(['2026-11-30', '2026-12-04'], '2026-12-04');
    expect(g.run).toBe(1);
    expect(g.freezesUsedThisWeek).toBe(0);
  });
  it('bridges a gap that crosses an ISO week boundary, charging each week separately', () => {
    // Sat 2026-11-28 (week of 11-23) and Wed 2026-12-02 (week of 11-30); Sun 11-29 belongs to the prior week.
    const g = garden(['2026-11-28', '2026-12-02'], '2026-12-02');
    expect(g).toMatchObject({ run: 2, freezesUsedThisWeek: 2 });
  });
  it('ignores duplicate days when counting plants', () => {
    expect(garden(['2026-11-30', '2026-11-30'], '2026-11-30').plants).toBe(1);
  });
});

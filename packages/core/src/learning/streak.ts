import { addDays, weekStart } from '../util/dates';

export const FREEZES_PER_WEEK = 2;

export interface GardenState {
  readonly plants: number;
  readonly run: number;
  readonly freezesUsedThisWeek: number;
  readonly playedToday: boolean;
}

/** Walks back from today; up to FREEZES_PER_WEEK missed days per ISO week are bridged for free. */
export function garden(playDays: readonly string[], today: string): GardenState {
  const days = new Set(playDays);
  const playedToday = days.has(today);
  const freezes = new Map<string, number>();
  const earliest = [...days].sort()[0];
  let cursor = playedToday ? today : addDays(today, -1);
  let run = 0;
  let pendingFreezes: string[] = [];
  while (earliest !== undefined && cursor >= earliest) {
    if (days.has(cursor)) {
      run += 1;
      pendingFreezes.forEach((d) => freezes.set(weekStart(d), (freezes.get(weekStart(d)) ?? 0) + 1));
      pendingFreezes = [];
    } else {
      const week = weekStart(cursor);
      const used = (freezes.get(week) ?? 0) + pendingFreezes.filter((d) => weekStart(d) === week).length;
      if (used >= FREEZES_PER_WEEK) break;
      pendingFreezes.push(cursor);
    }
    cursor = addDays(cursor, -1);
  }
  return {
    plants: days.size,
    run,
    freezesUsedThisWeek: freezes.get(weekStart(today)) ?? 0,
    playedToday,
  };
}

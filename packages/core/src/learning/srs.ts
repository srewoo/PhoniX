import { addDays } from '../util/dates';

export const INTERVAL_DAYS = [1, 2, 4, 7, 14] as const;
export type Box = 1 | 2 | 3 | 4 | 5;

export interface SrsItem {
  readonly itemId: string;
  readonly box: Box;
  readonly dueOn: string;
}

const clampBox = (n: number): Box => Math.min(5, Math.max(1, n)) as Box;

/** Leitner step: correct moves up a box, wrong returns to box 1. */
export function review(prev: SrsItem | undefined, itemId: string, correct: boolean, today: string): SrsItem {
  const box = correct ? clampBox((prev?.box ?? 1) + 1) : 1;
  return { itemId, box, dueOn: addDays(today, INTERVAL_DAYS[box - 1] as number) };
}

export function dueItems(items: Readonly<Record<string, SrsItem>>, today: string, limit: number): SrsItem[] {
  return Object.values(items)
    .filter((item) => item.dueOn <= today)
    .sort((a, b) => a.box - b.box || a.dueOn.localeCompare(b.dueOn))
    .slice(0, limit);
}

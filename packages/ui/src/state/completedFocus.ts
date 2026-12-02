import type { ProfileProgress } from '@phonix/core';
import { allUnits, findUnit } from '@phonix/content';

/**
 * Focus of every completed unit except `currentUnitId`, most recently completed first (feeds the speed-sounds step).
 * Completion order comes from `stickers`, which gets a unit's id the first time it is finished; replaying a unit does not
 * move it. A completed unit with no sticker (it should not happen) goes after them, latest in the curriculum first.
 */
export function completedFocus(progress: Pick<ProfileProgress, 'unitResults' | 'stickers'>, currentUnitId: string): string[][] {
  const done = (id: string) => id !== currentUnitId && Object.hasOwn(progress.unitResults, id);
  const byCompletion = [...progress.stickers].reverse().filter(done);
  const known = new Set(byCompletion);
  const strays = allUnits().map((r) => r.unit.id).filter((id) => done(id) && !known.has(id)).reverse();
  return [...new Set([...byCompletion, ...strays])]
    .map((id) => findUnit(id)?.unit.focus)
    .flatMap((focus) => (focus && focus.length > 0 ? [[...focus]] : [])); // Listening Land units teach no sounds
}

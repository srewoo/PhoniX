import type { Unit } from '@phonix/core';
import type { GameContext } from '../types';

export interface SortRound { readonly itemId: string; readonly text: string; readonly baskets: readonly string[]; readonly answer: string }

export function buildSortRounds(unit: Unit, ctx: GameContext): SortRound[] {
  return ctx.rng.shuffle(unit.words).slice(0, 8).flatMap((w) => {
    const answer = w.graphemes.find((id) => unit.focus.includes(id));
    return answer ? [{ itemId: `w:${w.text}`, text: w.text, baskets: unit.focus, answer }] : [];
  });
}

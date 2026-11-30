import { rimeOf, type Unit } from '@phonix/core';
import type { GameContext } from '../types';

export interface RhymeRound { readonly itemId: string; readonly prompt: string; readonly options: readonly string[]; readonly answer: string }

export function buildRhymeRounds(unit: Unit, ctx: GameContext): RhymeRound[] {
  const groups = new Map<string, string[]>();
  unit.words.forEach((w) => {
    const key = rimeOf(w, ctx.catalog);
    groups.set(key, [...(groups.get(key) ?? []), w.text]);
  });
  const rounds: RhymeRound[] = [];
  for (const [rime, words] of groups) {
    if (words.length < 2) continue;
    const [prompt, answer] = ctx.rng.shuffle(words) as [string, string];
    const others = unit.words.filter((w) => rimeOf(w, ctx.catalog) !== rime).map((w) => w.text);
    rounds.push({ itemId: `w:${answer}`, prompt, answer, options: ctx.rng.shuffle([answer, ...ctx.rng.shuffle(others).slice(0, 2)]) });
  }
  return ctx.rng.shuffle(rounds).slice(0, 5);
}

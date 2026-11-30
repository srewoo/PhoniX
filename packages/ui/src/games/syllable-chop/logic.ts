import type { Unit } from '@phonix/core';
import type { GameContext } from '../types';

export interface ChopRound { readonly itemId: string; readonly text: string; readonly cuts: readonly number[] }

export function cutsFor(syllables: readonly string[]): number[] {
  const cuts: number[] = [];
  let at = 0;
  syllables.slice(0, -1).forEach((s) => { at += s.length; cuts.push(at); });
  return cuts;
}

export function buildChopRounds(unit: Unit, ctx: GameContext): ChopRound[] {
  return ctx.rng.shuffle(unit.words.filter((w) => w.syllables)).slice(0, 5)
    .map((w) => ({ itemId: `w:${w.text}`, text: w.text, cuts: cutsFor(w.syllables as string[]) }));
}

export function isChopCorrect(round: ChopRound, cuts: readonly number[]): boolean {
  const a = [...new Set(cuts)].sort((x, y) => x - y);
  return a.length === round.cuts.length && a.every((c, i) => c === round.cuts[i]);
}

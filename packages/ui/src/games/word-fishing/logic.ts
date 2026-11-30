import type { Unit, Word } from '@phonix/core';
import type { GameContext } from '../types';

export interface FishRound { readonly itemId: string; readonly word: Word; readonly real: boolean }

export function buildFishRounds(unit: Unit, ctx: GameContext): FishRound[] {
  const real = ctx.rng.shuffle(unit.words).slice(0, 4).map((word) => ({ itemId: `w:${word.text}`, word, real: true }));
  const silly = ctx.rng.shuffle(unit.nonsense).slice(0, 4).map((word) => ({ itemId: `n:${word.text}`, word, real: false }));
  return ctx.rng.shuffle([...real, ...silly]);
}

export const isFishCorrect = (round: FishRound, keep: boolean): boolean => keep === round.real;

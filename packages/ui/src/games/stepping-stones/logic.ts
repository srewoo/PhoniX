import type { Unit, Word } from '@phonix/core';
import type { GameContext } from '../types';

export interface StonesRound { readonly itemId: string; readonly word: Word; readonly stones: number }

export function buildStonesRounds(unit: Unit, ctx: GameContext): StonesRound[] {
  return ctx.rng.shuffle(unit.words.filter((w) => w.graphemes.length >= 2 && w.graphemes.length <= 5)).slice(0, 5)
    .map((word) => ({ itemId: `w:${word.text}`, word, stones: Math.min(7, word.graphemes.length + 2) }));
}

export const isStonesCorrect = (round: StonesRound, hops: number): boolean => hops === round.word.graphemes.length;

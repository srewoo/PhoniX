import type { Unit } from '@phonix/core';
import type { GameContext } from '../types';

export interface WandRound { readonly itemId: string; readonly from: string; readonly to: string; readonly wand: string; readonly target: 'from' | 'to' }

export function buildWandRounds(unit: Unit, ctx: GameContext): WandRound[] {
  return ctx.rng.shuffle(unit.words.filter((w) => w.from && w.wand)).slice(0, 6).map((w) => ({
    itemId: `w:${w.text}`, from: w.from as string, to: w.text, wand: w.wand as string, target: ctx.rng.next() < 0.6 ? 'to' : 'from',
  }));
}

export const isWandCorrect = (round: WandRound, applied: boolean): boolean => applied === (round.target === 'to');

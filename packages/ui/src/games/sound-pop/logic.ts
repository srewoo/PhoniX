import { graphemePick, type PickRound, type Unit } from '@phonix/core';
import type { GameContext } from '../types';

export function buildSoundPopRounds(unit: Unit, ctx: GameContext): PickRound[] {
  if (unit.focus.length === 0) return [];
  const count = Math.min(6, Math.max(4, unit.focus.length * 2));
  const optionCount = ctx.level === 'basic' ? 3 : 4;
  return Array.from({ length: count }, (_, i) =>
    graphemePick(unit.focus[i % unit.focus.length] as string, ctx.catalog, ctx.taughtGraphemes, ctx.rng, optionCount));
}

import { spell, type GraphemeCatalog, type Unit, type Word } from '@phonix/core';
import type { GameContext } from '../types';

export interface BuildRound { readonly itemId: string; readonly word: Word; readonly tiles: readonly string[] }

export function buildBuildRounds(unit: Unit, ctx: GameContext): BuildRound[] {
  const words = unit.words.filter((w) => w.graphemes.length >= 2 && w.graphemes.length <= 6 && (ctx.level !== 'basic' || w.picture));
  return ctx.rng.shuffle(words).slice(0, 5).map((word) => {
    const shown = new Set(word.graphemes.map((id) => ctx.catalog.get(id)?.display));
    const distractors = ctx.rng.shuffle(ctx.taughtGraphemes.filter((id) =>
      !word.graphemes.includes(id) && !shown.has(ctx.catalog.get(id)?.display))).slice(0, 2);
    return { itemId: `w:${word.text}`, word, tiles: ctx.rng.shuffle([...word.graphemes, ...distractors]) };
  });
}

export function isBuildCorrect(round: BuildRound, chosen: readonly string[], catalog: GraphemeCatalog): boolean {
  try { return spell(chosen, catalog) === round.word.text; } catch { return false; }
}

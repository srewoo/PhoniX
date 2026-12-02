import { picturesThrough } from '@phonix/content';
import { minimalPairs, pictureWordPick, type Unit, type Word } from '@phonix/core';
import type { GameContext } from '../types';

export interface SlideRound {
  readonly itemId: string;
  readonly word: Word;
  readonly options: readonly string[];
  /** Basic: a picture per option, so a pre-reader answers by blending, not by reading. */
  readonly pictures: Readonly<Record<string, string>> | null;
}

const ROUNDS = 5;

export function buildSlideRounds(unit: Unit, ctx: GameContext): SlideRound[] {
  const pool = [...new Set([...unit.words.map((w) => w.text), ...ctx.knownWords])];
  const words = ctx.rng.shuffle(unit.words.filter((w) => w.graphemes.length >= 2 && w.graphemes.length <= 4));
  if (ctx.level === 'basic') {
    const pictures = picturesThrough(unit.id);
    const rounds = words.flatMap((word) => {
      const pick = pictureWordPick(word, pool, pictures, ctx.rng);
      return pick ? [{ itemId: pick.itemId, word, options: pick.options, pictures: pick.pictures ?? null }] : [];
    });
    if (rounds.length > 0) return rounds.slice(0, ROUNDS);
  }
  return words.slice(0, ROUNDS).map((word) => ({
    itemId: `w:${word.text}`, word, pictures: null,
    options: ctx.rng.shuffle([word.text, ...minimalPairs(word.text, pool, 2, ctx.rng)]),
  }));
}

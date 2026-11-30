import { allUnits } from '@phonix/content';
import { minimalPairs, type Unit, type Word } from '@phonix/core';
import type { GameContext } from '../types';

export interface SlideRound {
  readonly itemId: string;
  readonly word: Word;
  readonly options: readonly string[];
  readonly pictures: Readonly<Record<string, string>> | null;
}

/** Pictures for this unit's words and every earlier unit's words. */
function pictureLookup(unit: Unit): Map<string, string> {
  const units = allUnits();
  const idx = units.findIndex((r) => r.unit.id === unit.id);
  const upTo = idx < 0 ? [unit] : units.slice(0, idx + 1).map((r) => r.unit);
  const map = new Map<string, string>();
  for (const u of upTo) for (const w of u.words) if (w.picture) map.set(w.text, w.picture);
  for (const w of unit.words) if (w.picture) map.set(w.text, w.picture);
  return map;
}

export function buildSlideRounds(unit: Unit, ctx: GameContext): SlideRound[] {
  const pictureOf = pictureLookup(unit);
  const pool = [...new Set([...unit.words.map((w) => w.text), ...ctx.knownWords])];
  return ctx.rng.shuffle(unit.words.filter((w) => w.graphemes.length >= 2 && w.graphemes.length <= 4)).slice(0, 5).map((word) => {
    if (ctx.level === 'basic' && pictureOf.has(word.text)) {
      const withPic = pool.filter((t) => pictureOf.has(t));
      const options = ctx.rng.shuffle([word.text, ...minimalPairs(word.text, withPic, 2, ctx.rng)]);
      if (options.length >= 3) {
        return { itemId: `w:${word.text}`, word, options, pictures: Object.fromEntries(options.map((o) => [o, pictureOf.get(o) as string])) };
      }
    }
    const options = ctx.rng.shuffle([word.text, ...minimalPairs(word.text, pool, 2, ctx.rng)]);
    return { itemId: `w:${word.text}`, word, options, pictures: null };
  });
}

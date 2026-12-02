import type { Word } from '../model/schema';

/** Listening Land is world 0: it teaches no letters, so its words are never counted as taught. */
export const LISTENING_WORLD_ID = 0;
export const LISTENING_UNIT_COUNT = 4;

/**
 * How many beats (syllables) a spoken word has: the stored syllable split where the curriculum has one (rabbit is
 * rab-bit), otherwise the explicit `beats` count on the word. Undefined when neither is stored.
 */
export function beatCount(word: Pick<Word, 'syllables' | 'beats'>): number | undefined {
  return word.syllables?.length ?? word.beats;
}

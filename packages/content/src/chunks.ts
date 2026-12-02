import { GRAPHEMES } from './graphemes';

/** A longer word is read in chunks from this many graphemes (shorter words are simply sounded out). */
export const CHUNK_MIN_GRAPHEMES = 4;

/** Letters a grapheme spells ("a_e" spells two, "sh" two, "t" one). */
const lettersOf = (id: string): number => (GRAPHEMES.get(id)?.display ?? '').replace('_', '').length;

/**
 * Chunks from a stored syllable split ("sun" + "set"). Each chunk boundary must fall between graphemes; if a split
 * digraph or a grapheme straddles a boundary, or the pieces do not spell the word, the split is not used.
 */
function bySyllables(ids: readonly string[], syllables: readonly string[]): string[][] | undefined {
  const chunks: string[][] = [];
  let at = 0;
  for (const syllable of syllables) {
    const chunk: string[] = [];
    let letters = 0;
    while (at < ids.length && letters < syllable.length) {
      letters += lettersOf(ids[at] as string);
      chunk.push(ids[at++] as string);
    }
    if (letters !== syllable.length) return undefined;
    chunks.push(chunk);
  }
  return at === ids.length ? chunks : undefined;
}

/**
 * One-syllable words of 4+ graphemes (exactly one vowel grapheme, consonants either side):
 *  - 2+ consonant graphemes before the vowel: onset | rime  (st|op, tr|ain, spl|ash, st|ake).
 *  - a single consonant before the vowel and a final cluster of 2+: the vowel stays with the first sound,
 *    covering the last two letters (la|mp, ne|st, chi|mp). Splitting l|amp would leave a one-letter first chunk that is
 *    no easier to read than the word's first sound, so it is not used.
 *  - anything else (a vowel first, one consonant either side, a second vowel, morphemes) is not chunked.
 * Onset and rime is how UK phonics teaches the structure; the CV|CC form is what "cover the last two letters" gives.
 */
function byOnsetRime(ids: readonly string[]): string[][] | undefined {
  const kinds = ids.map((id) => GRAPHEMES.get(id)?.kind);
  const vowels = kinds.flatMap((k, i) => (k === 'vowel' ? [i] : []));
  if (vowels.length !== 1 || kinds.some((k) => k !== 'vowel' && k !== 'consonant')) return undefined;
  const v = vowels[0] as number;
  const coda = ids.length - v - 1;
  if (v >= 2 && coda >= 1) return [ids.slice(0, v), ids.slice(v)];
  if (v === 1 && coda >= 2) return [ids.slice(0, v + 1), ids.slice(v + 1)];
  return undefined;
}

/**
 * Splits a word's graphemes into 2+ chunks to read one at a time ("cover the end of the word with a finger"), or
 * undefined when it should not be chunked: under 4 graphemes, or no reliable split. Multi-syllable words are split
 * only where the curriculum stores their parts (`syllables`: World 7) and the parts fall between graphemes (kit|ten cuts the double-letter grapheme tt, so it is left alone); a vowel-consonant rule
 * for other multi-syllable words is not reliable (garden, rabbit, robot, ...), so they are left alone.
 */
export function chunkGraphemeIds(ids: readonly string[], syllables?: readonly string[]): readonly (readonly string[])[] | undefined {
  if (ids.length < CHUNK_MIN_GRAPHEMES || ids.some((id) => !GRAPHEMES.has(id))) return undefined;
  if (syllables && syllables.length > 1) return bySyllables(ids, syllables);
  return byOnsetRime(ids);
}

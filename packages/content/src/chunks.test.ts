import { describe, expect, it } from 'vitest';
import { allUnits, chunkGraphemeIds, GRAPHEMES, wordChunks, wordGraphemes, wordSyllables } from './index';

const g = (word: string): readonly string[] => wordGraphemes(word) as readonly string[];
const texts = (word: string) => wordChunks(word)?.map((c) => c.join(','));

describe('chunkGraphemeIds', () => {
  it('splits onset and rime when the onset has 2+ consonants', () => {
    expect(chunkGraphemeIds(['s', 't', 'o', 'p'])).toEqual([['s', 't'], ['o', 'p']]);
    expect(chunkGraphemeIds(['t', 'r', 'ai', 'n'])).toEqual([['t', 'r'], ['ai', 'n']]);
    expect(chunkGraphemeIds(['s', 'p', 'l', 'a', 'sh'])).toEqual([['s', 'p', 'l'], ['a', 'sh']]);
  });
  it('keeps the vowel with a single-consonant onset and covers the final cluster (la|mp)', () => {
    expect(chunkGraphemeIds(['l', 'a', 'm', 'p'])).toEqual([['l', 'a'], ['m', 'p']]);
    expect(chunkGraphemeIds(['ch', 'i', 'm', 'p'])).toEqual([['ch', 'i'], ['m', 'p']]);
  });
  it('treats a split digraph as the vowel (st|a_e,k)', () => {
    expect(chunkGraphemeIds(['s', 't', 'a_e', 'k'])).toEqual([['s', 't'], ['a_e', 'k']]);
  });
  it('does not chunk under 4 graphemes, unknown ids, vowel-first or one-consonant-each-side shapes', () => {
    expect(chunkGraphemeIds(['s', 'a', 't'])).toBeUndefined();
    expect(chunkGraphemeIds(['sh', 'i', 'p'])).toBeUndefined();
    expect(chunkGraphemeIds(['a', 'n', 'd', 's'])).toBeUndefined();
    expect(chunkGraphemeIds(['s', 'a', 'x', 'q'])).toBeUndefined();
    expect(chunkGraphemeIds(['g', 'ar', 'd', 'e', 'n'])).toBeUndefined(); // two vowel graphemes: multi-syllable, no stored split
  });
  it('uses stored syllables, including across split digraphs, and rejects a split that does not fall between graphemes', () => {
    expect(chunkGraphemeIds(['c', 'u', 'p', 'c', 'a_e', 'k'], ['cup', 'cake'])).toEqual([['c', 'u', 'p'], ['c', 'a_e', 'k']]);
    expect(chunkGraphemeIds(['n', 'o_e', 't', 'b', 'oo-s', 'k'], ['note', 'book'])).toEqual([['n', 'o_e', 't'], ['b', 'oo-s', 'k']]);
    expect(chunkGraphemeIds(['c', 'u', 'p', 'c', 'a_e', 'k'], ['cupca', 'ke'])).toBeUndefined();
    expect(chunkGraphemeIds(['c', 'u', 'p', 'c', 'a_e', 'k'], ['cup', 'cak'])).toBeUndefined();
  });
});

describe('wordChunks on the curriculum', () => {
  /** True when some syllable ends inside a grapheme (kit|ten cuts tt, whis|tle cuts the st of a sleepy t). */
  const cutsAGrapheme = (graphemes: readonly string[], syllables: readonly string[]): boolean => {
    const ends = new Set<number>();
    let at = 0;
    for (const id of graphemes) ends.add(at += (GRAPHEMES.get(id)?.display ?? '').replace('_', '').length);
    let end = 0;
    return syllables.some((s) => !ends.has(end += s.length));
  };
  it('every word with stored syllables chunks into them, except short words and splits that would cut a grapheme', () => {
    const withSyl = allUnits().flatMap((r) => r.unit.words).filter((w) => w.syllables);
    const whole = withSyl.filter((w) => w.graphemes.length < 4 || cutsAGrapheme(w.graphemes, w.syllables ?? []));
    for (const t of ['kitten', 'rabbit', 'whistle', 'mission', 'subway']) expect(whole.map((w) => w.text)).toContain(t);
    for (const w of whole) expect(wordChunks(w.text), w.text).toBeUndefined();
    const split = withSyl.filter((w) => !whole.includes(w));
    expect(split.length).toBeGreaterThan(50);
    for (const w of split) {
      const chunks = wordChunks(w.text);
      expect(chunks, w.text).toBeDefined();
      expect(chunks?.flat(), w.text).toEqual(w.graphemes);
      expect(chunks?.length, w.text).toBe(wordSyllables(w.text)?.length);
    }
  });
  it('every chunked word has 4+ graphemes, 2+ non-empty chunks that rejoin to the word', () => {
    let chunked = 0;
    for (const { unit } of allUnits()) for (const w of unit.words) {
      const chunks = wordChunks(w.text);
      if (!chunks) continue;
      chunked++;
      expect(w.graphemes.length, w.text).toBeGreaterThanOrEqual(4);
      expect(chunks.length).toBeGreaterThanOrEqual(2);
      expect(chunks.every((c) => c.length > 0), w.text).toBe(true);
      expect(chunks.flat()).toEqual(w.graphemes);
    }
    expect(chunked).toBeGreaterThan(20);
  });
  it('words under 4 graphemes and heart words are never chunked', () => {
    for (const { unit } of allUnits()) for (const w of unit.words) if (w.graphemes.length < 4) expect(wordChunks(w.text), w.text).toBeUndefined();
    expect(wordChunks('the')).toBeUndefined();
  });
  it('gives familiar splits', () => {
    expect(g('sunset')).toBeDefined();
    expect(texts('sunset')).toEqual(['s,u,n', 's,e,t']);
  });
});

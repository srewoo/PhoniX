import { describe, expect, it } from 'vitest';
import { TEST_CATALOG } from '../curriculum/testCatalog';
import { createRng } from '../util/rng';
import { graphemePick, minimalPairs, wordPick } from './rounds';

describe('graphemePick', () => {
  it('builds a round with the answer and distinct-sound distractors', () => {
    const round = graphemePick('s', TEST_CATALOG, ['s', 'a', 't', 'p', 'i'], createRng(1), 3);
    expect(round.itemId).toBe('g:s');
    expect(round.prompt).toBe('phoneme.s');
    expect(round.options).toHaveLength(3);
    expect(round.options).toContain('s');
    expect(new Set(round.options).size).toBe(3);
  });
  it('never offers two options that look the same', () => {
    const catalog = new Map(TEST_CATALOG);
    catalog.set('o', { id: 'o', display: 'o', kind: 'vowel', phoneme: 'o' });
    catalog.set('o-open', { id: 'o-open', display: 'o', kind: 'vowel', phoneme: 'oa' });
    for (let seed = 0; seed < 20; seed++) {
      const round = graphemePick('o', catalog, ['o', 'o-open', 's', 't'], createRng(seed), 3);
      expect(round.options).not.toContain('o-open');
    }
  });
  it('shrinks the option count when the pool is small', () => {
    expect(graphemePick('s', TEST_CATALOG, ['s', 'a'], createRng(1), 4).options).toHaveLength(2);
  });
});

describe('minimalPairs', () => {
  it('prefers words that differ by one letter', () => {
    const picks = minimalPairs('ship', ['chip', 'shop', 'banana', 'sip', 'cat'], 2, createRng(3));
    expect(picks.every((w) => ['chip', 'shop', 'sip'].includes(w))).toBe(true);
  });
  it('never returns the target', () => {
    expect(minimalPairs('cat', ['cat', 'bat'], 2, createRng(1))).toEqual(['bat']);
  });
});

describe('wordPick', () => {
  it('uses the word audio key and includes the answer', () => {
    const round = wordPick({ text: 'sat', graphemes: ['s', 'a', 't'] }, ['pat', 'sit', 'tap'], createRng(2));
    expect(round).toMatchObject({ itemId: 'w:sat', prompt: 'word.sat', answer: 'sat', display: 'word' });
    expect(round.options).toContain('sat');
  });
});

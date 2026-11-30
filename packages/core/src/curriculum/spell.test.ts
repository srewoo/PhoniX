import { describe, expect, it } from 'vitest';
import { rimeOf, spell, tokenize } from './spell';
import { TEST_CATALOG } from './testCatalog';

describe('spell', () => {
  it('joins plain graphemes', () => {
    expect(spell(['sh', 'i', 'p'], TEST_CATALOG)).toBe('ship');
  });
  it('places the e of a split digraph after the following grapheme', () => {
    expect(spell(['c', 'a_e', 'k'], TEST_CATALOG)).toBe('cake');
    expect(spell(['th', 'e_e', 's'], TEST_CATALOG)).toBe('these');
  });
  it('supports morphemes', () => {
    expect(spell(['un', 'p', 'a', 'k'], TEST_CATALOG)).toBe('unpak');
  });
  it('throws on an unknown grapheme', () => {
    expect(() => spell(['zz'], TEST_CATALOG)).toThrow('Unknown grapheme "zz"');
  });
  it('throws when a split digraph has nothing after it', () => {
    expect(() => spell(['c', 'a_e'], TEST_CATALOG)).toThrow('Split digraph "a_e" needs a following grapheme');
  });
});

describe('rimeOf', () => {
  it('returns graphemes from the last vowel to the end', () => {
    const word = { text: 'cake', graphemes: ['c', 'a_e', 'k'] };
    expect(rimeOf(word, TEST_CATALOG)).toBe('a_e+k');
  });
});

describe('tokenize', () => {
  it('lowercases and strips punctuation', () => {
    expect(tokenize('The cat sat. I can!')).toEqual(['the', 'cat', 'sat', 'i', 'can']);
  });
});

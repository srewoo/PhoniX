import { describe, expect, it } from 'vitest';
import { TEST_CATALOG } from './testCatalog';
import { displayTokens, graphemeName, letterLayout, plainText, splitHead, spokenText, textParts } from './display';

describe('displayTokens', () => {
  it('keeps capitals and punctuation for display while giving a lower-case token for logic', () => {
    expect(displayTokens('Tip and Hen get mud!')).toEqual([
      { shown: 'Tip', token: 'tip' }, { shown: 'and', token: 'and' }, { shown: 'Hen', token: 'hen' },
      { shown: 'get', token: 'get' }, { shown: 'mud!', token: 'mud' },
    ]);
  });
  it('drops chunks that hold no letters and splits commas off nothing', () => {
    expect(displayTokens('ten, nine , eight.').map((t) => t.token)).toEqual(['ten', 'nine', 'eight']);
  });
});

describe('letterLayout', () => {
  const catalog = new Map([...TEST_CATALOG, ['l', { id: 'l', display: 'l', kind: 'consonant' as const, phoneme: 'l' }],
    ['i_e', { id: 'i_e', display: 'i_e', kind: 'vowel' as const, phoneme: 'ie' }]]);
  it('puts a split digraph in its real positions: like is l i k e, with i and e linked', () => {
    const layout = letterLayout(['l', 'i_e', 'k'], catalog);
    expect(layout.map((c) => c.text).join('')).toBe('like');
    expect(layout).toEqual([
      { text: 'l', grapheme: 0, part: 'whole' },
      { text: 'i', grapheme: 1, part: 'split-head' },
      { text: 'k', grapheme: 2, part: 'whole' },
      { text: 'e', grapheme: 1, part: 'split-tail' },
    ]);
  });
  it('keeps digraphs as one cell', () => {
    expect(letterLayout(['sh', 'i', 'p'], catalog).map((c) => c.text)).toEqual(['sh', 'i', 'p']);
  });
  it('can lay out a partly built word (no tail until the next grapheme lands)', () => {
    expect(letterLayout(['l', 'i_e'], catalog).map((c) => c.text)).toEqual(['l', 'i']);
  });
});

describe('split digraph labels (polish C1, C2)', () => {
  it('finds the vowel of a split digraph display or id, and nothing for other graphemes', () => {
    expect(splitHead('a_e')).toBe('a');
    expect(splitHead('u_e-oo')).toBe('u');
    expect(splitHead('sh')).toBeNull();
    expect(splitHead('e')).toBeNull();
  });
  it('names a lone split digraph in a spoken-friendly way', () => {
    expect(graphemeName('a_e')).toBe('a, consonant, e');
    expect(graphemeName('u_e-oo')).toBe('u, consonant, e');
    expect(graphemeName('sh')).toBe('sh');
  });
  it('splits text into plain runs and split digraphs, raw ids included', () => {
    expect(textParts('Play a_e')).toEqual([{ kind: 'text', text: 'Play ' }, { kind: 'split', head: 'a' }]);
    expect(textParts('Sort by the magic e: a_e, u_e-oo.')).toEqual([
      { kind: 'text', text: 'Sort by the magic e: ' }, { kind: 'split', head: 'a' }, { kind: 'text', text: ', ' },
      { kind: 'split', head: 'u' }, { kind: 'text', text: '.' },
    ]);
    expect(textParts('s a t p')).toEqual([{ kind: 'text', text: 's a t p' }]);
  });
  it('writes split digraphs as "a-e" where only plain text fits (aria labels)', () => {
    expect(plainText('Play a_e')).toBe('Play a-e');
    expect(plainText('e_e and open e')).toBe('e-e and open e');
    expect(plainText('u_e-oo')).toBe('u-e');
    expect(plainText('a_e, i_e')).not.toContain('_');
  });
  it('names split digraphs in running text the way the drawing is named, for aria labels (fix round 1)', () => {
    expect(spokenText('e_e and open e')).toBe('e, consonant, e and open e');
    expect(spokenText('u_e-oo')).toBe('u, consonant, e');
    expect(spokenText('s a t p')).toBe('s a t p');
  });
});

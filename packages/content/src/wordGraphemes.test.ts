import { describe, expect, it } from 'vitest';
import { spell } from '@phonix/core';
import { allUnits, GRAPHEMES, wordGraphemes } from './index';

describe('wordGraphemes', () => {
  it('finds the graphemes of taught, nonsense and UK words, and nothing for unknown text', () => {
    expect(wordGraphemes('sat')).toEqual(['s', 'a', 't']);
    expect(wordGraphemes('zzzz')).toBeUndefined();
  });
  it('agrees across units: a word never has two different breakdowns, and each one spells the word', () => {
    for (const { unit } of allUnits()) {
      for (const w of [...unit.words, ...unit.nonsense, ...(unit.uk?.words ?? [])]) {
        expect(wordGraphemes(w.text), w.text).toEqual(w.graphemes);
        expect(spell(w.graphemes, GRAPHEMES), w.text).toBe(w.text);
      }
    }
  });
});

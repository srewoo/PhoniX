import { describe, expect, it } from 'vitest';
import { CATALOG, MEANINGS, UNIT, w } from '../learning/meaningFixture';
import { checkMeanings } from './meaningRules';

const TAUGHT = new Set(['s', 'a', 't', 'p', 'i', 'e', 'un', 're']);

describe('checkMeanings (polish C3 validator)', () => {
  it('accepts a unit whose meaning words are taught base + the unit affix', () => {
    expect(checkMeanings(UNIT, TAUGHT, MEANINGS, CATALOG)).toEqual([]);
  });
  it('requires a meaning round on a unit that teaches an affix with a meaning', () => {
    expect(checkMeanings({ ...UNIT, meanings: undefined }, TAUGHT, MEANINGS, CATALOG))
      .toEqual(['w7-u02: teaches affixes with a meaning (un, re), so it needs at least 3 meaning words']);
  });
  it('rejects a word that is not in the unit, or does not split into base + affix', () => {
    const unit = { ...UNIT, words: [...UNIT.words, w('untapp', ['un', 't', 'a', 'pp'], 'tap')], meanings: [...UNIT.meanings!, 'nope', 'untapp'] };
    expect(checkMeanings(unit, TAUGHT, MEANINGS, CATALOG)).toEqual([
      'w7-u02: meaning word "nope" is not a word of this unit',
      'w7-u02: meaning word "untapp" is not a taught base (from) plus one of the unit affixes',
    ]);
  });
  it('rejects a word whose base uses an untaught grapheme', () => {
    expect(checkMeanings(UNIT, new Set(['s', 'a', 't', 'p', 'un', 're']), MEANINGS, CATALOG))
      .toContain('w7-u02: meaning word "untie" has an untaught base "tie"');
  });
  it('needs at least one other taught affix with a different meaning for distractors', () => {
    const unit = { ...UNIT, focus: ['un'], meanings: ['untie', 'unsap', 'unpat'] };
    expect(checkMeanings(unit, new Set(['s', 'a', 't', 'p', 'i', 'e', 'un']), MEANINGS, CATALOG))
      .toEqual(['untie', 'unsap', 'unpat'].map((t) => `w7-u02: meaning word "${t}" has no fair distractor (a taught affix that fits its word class, or the base word)`));
  });
  it('a distractor only counts as fair when it fits the word class, unless the affix always offers the base (fix round 1)', () => {
    const adjOnly = { ...MEANINGS, affixes: new Map([...MEANINGS.affixes, ['un', { affix: 'un', before: 'instruction.meaning-not', takes: ['adjective' as const] }]]) };
    expect(checkMeanings(UNIT, TAUGHT, adjOnly, CATALOG)).toContain('w7-u02: meaning word "retap" has no fair distractor (a taught affix that fits its word class, or the base word)');
    const withBase = { ...adjOnly, affixes: new Map([...adjOnly.affixes].map(([k, v]) => [k, { ...v, withBase: true }])) };
    expect(checkMeanings(UNIT, TAUGHT, withBase, CATALOG)).toEqual([]);
  });
  it('covers every meaning affix the unit teaches', () => {
    const unit = { ...UNIT, meanings: ['untie', 'unsap', 'unpat'] };
    expect(checkMeanings(unit, TAUGHT, MEANINGS, CATALOG)).toEqual(['w7-u02: no meaning word for affix "re"']);
  });
  it('flags a meaning table entry whose clip has no text', () => {
    const broken = { ...MEANINGS, texts: { ...MEANINGS.texts, 'instruction.meaning-again': '' } };
    expect(checkMeanings(UNIT, TAUGHT, broken, CATALOG)).toContain('meaning table: "re" names clip "instruction.meaning-again" with no text');
  });
});

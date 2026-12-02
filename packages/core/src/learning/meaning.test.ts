import { describe, expect, it } from 'vitest';
import { createRng } from '../util/rng';
import { buildMeaningRounds, decompose, meaningPhrase } from './meaning';
import { CATALOG, MEANINGS, UNIT, w } from './meaningFixture';

describe('meaning phrases (polish C3)', () => {
  it('builds the written phrase and the clips that say it, the base word in the middle', () => {
    expect(meaningPhrase('fair', MEANINGS.affixes.get('un') ?? null, MEANINGS.texts)).toEqual({ text: 'not fair', keys: ['instruction.meaning-not', 'word.fair'] });
    expect(meaningPhrase('play', MEANINGS.affixes.get('re') ?? null, MEANINGS.texts)).toEqual({ text: 'play again', keys: ['word.play', 'instruction.meaning-again'] });
    expect(meaningPhrase('slow', MEANINGS.affixes.get('suf-ly') ?? null, MEANINGS.texts).text).toBe('in a slow way');
    expect(meaningPhrase('fair', null, MEANINGS.texts)).toEqual({ text: 'fair', keys: ['word.fair'] });
  });
});

describe('decompose', () => {
  it('splits a word into its taught base and the unit affix, prefix or suffix', () => {
    expect(decompose(UNIT.words[0]!, UNIT.focus, MEANINGS, CATALOG)).toEqual({ base: 'tie', affix: 'un' });
    const slowly = w('slowly', ['s', 'l', 'o', 'w', 'suf-ly'], 'slow');
    const cat = new Map([...CATALOG, ...['l', 'o', 'w'].map((id) => [id, { id, display: id, kind: 'consonant' as const, phoneme: id }] as const)]);
    expect(decompose(slowly, ['suf-ly'], MEANINGS, cat)).toEqual({ base: 'slow', affix: 'suf-ly' });
  });
  it('rejects a word whose letters are not just base + affix (a doubled consonant, a wrong base)', () => {
    expect(decompose(w('untap', ['un', 't', 'a', 'pp'], 'tap'), UNIT.focus, MEANINGS, CATALOG)).toBeNull();
    expect(decompose(w('untie', ['un', 't', 'i', 'e'], 'tip'), UNIT.focus, MEANINGS, CATALOG)).toBeNull();
    expect(decompose(w('tie', ['t', 'i', 'e'], 'tie'), UNIT.focus, MEANINGS, CATALOG)).toBeNull();
  });
});

describe('buildMeaningRounds', () => {
  const rounds = buildMeaningRounds({ unit: UNIT, catalog: CATALOG, taughtGraphemes: ['s', 'a', 't', 'p', 'i', 'un', 're', 'dis'], meanings: MEANINGS, rng: createRng(4) });
  it('makes one round per meaning word, mixing the affixes', () => {
    expect(rounds).toHaveLength(5);
    expect(new Set(rounds.map((r) => r.itemId.slice(0, 4)))).toEqual(new Set(['m:un', 'm:re']));
    const firstTwo = rounds.slice(0, 2).map((r) => r.answer).sort();
    expect(firstTwo).toEqual(['re', 'un']);
  });
  it('says and shows the word, the options are spoken and written phrases, the answer is the affix meaning', () => {
    const r = rounds.find((x) => x.itemId === 'm:untie')!;
    expect(r).toMatchObject({ display: 'meaning', prompt: 'word.untie', word: 'untie', answer: 'un' });
    expect(r.phrases?.un).toEqual({ text: 'not tie', keys: ['instruction.meaning-not', 'word.tie'] });
    expect(r.options).toContain('un');
    expect(r.options).toHaveLength(3);
  });
  it('distractors use other taught affixes (the same unit first), never the same phrase twice', () => {
    for (const r of rounds) {
      const texts = r.options.map((o) => r.phrases?.[o]?.text);
      expect(new Set(texts).size).toBe(texts.length);
      expect(r.options.filter((o) => o !== r.answer && o !== 'base').every((o) => ['un', 're', 'dis'].includes(o))).toBe(true);
    }
    const re = rounds.find((x) => x.answer === 're')!;
    expect(re.options).toContain('un'); // the unit's other affix is always a choice
  });
  it('fills with the plain base word when too few other affixes are taught', () => {
    const [r] = buildMeaningRounds({ unit: UNIT, catalog: CATALOG, taughtGraphemes: ['un', 're'], meanings: MEANINGS, rng: createRng(1) });
    expect(r?.options).toContain('base');
    expect(r?.options).toHaveLength(3);
  });
  it('is empty for a unit without meaning words', () => {
    expect(buildMeaningRounds({ unit: { ...UNIT, meanings: [] }, catalog: CATALOG, taughtGraphemes: ['un'], meanings: MEANINGS, rng: createRng(1) })).toEqual([]);
  });
});

describe('fair distractors (fix round 1)', () => {
  const table = {
    affixes: new Map([...MEANINGS.affixes, ['ful', { affix: 'ful', before: 'instruction.meaning-full-of', takes: ['noun' as const] }],
      ['er', { affix: 'er', before: 'instruction.meaning-more', takes: ['adjective' as const] }],
      ['pl', { affix: 'pl', before: 'instruction.meaning-more-than-one', takes: ['noun' as const], withBase: true }]]),
    texts: { ...MEANINGS.texts, 'instruction.meaning-full-of': 'full of', 'instruction.meaning-more': 'more', 'instruction.meaning-more-than-one': 'more than one' },
  };
  const slowly = w('slowly', ['s', 'l', 'o', 'w', 'suf-ly'], 'slow');
  const cat = new Map([...CATALOG, ...['l', 'o', 'w'].map((id) => [id, { id, display: id, kind: 'consonant' as const, phoneme: id }] as const),
    ['ful', { id: 'ful', display: 'ful', kind: 'morpheme' as const, phoneme: null }], ['er', { id: 'er', display: 'er', kind: 'morpheme' as const, phoneme: null }]]);
  it('ranks affixes that fit the word class before the unit\'s own affixes that do not ("more slow", not "full of slow")', () => {
    const unit = { ...UNIT, focus: ['suf-ly', 'ful'], words: [slowly], meanings: ['slowly'] };
    for (let seed = 1; seed < 8; seed++) {
      const [r] = buildMeaningRounds({ unit, catalog: cat, taughtGraphemes: ['un', 'er', 'ful', 'suf-ly'], meanings: table, rng: createRng(seed) });
      expect([...r!.options].sort()).toEqual(['er', 'suf-ly', 'un']);
    }
  });
  it('always offers the plain base word for an affix marked withBase (cats against "cat")', () => {
    const cats = w('catpl', ['c', 'a', 't', 'pl'], 'cat');
    const catalog = new Map([...CATALOG, ['pl', { id: 'pl', display: 'pl', kind: 'morpheme' as const, phoneme: null }]]);
    const unit = { ...UNIT, focus: ['pl'], words: [cats], meanings: ['catpl'] };
    const [r] = buildMeaningRounds({ unit, catalog, taughtGraphemes: ['un', 're', 'dis', 'pl'], meanings: table, rng: createRng(2) });
    expect(r?.options).toContain('base');
    expect(r?.phrases?.base?.text).toBe('cat');
  });
});

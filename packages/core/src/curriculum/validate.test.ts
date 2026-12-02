import { describe, expect, it } from 'vitest';
import type { Unit, World } from '../model/schema';
import { TEST_CATALOG } from './testCatalog';
import { MEANINGS } from '../learning/meaningFixture';
import { validateCurriculum } from './validate';

const w = (text: string, graphemes: string[], extra = {}) => ({ text, graphemes, ...extra });
const sixWords = [w('at', ['a', 't']), w('pat', ['p', 'a', 't'], { picture: '🫳' }), w('tap', ['t', 'a', 'p'], { picture: '🚰' }),
  w('sat', ['s', 'a', 't'], { picture: '🪑' }), w('sap', ['s', 'a', 'p'], { picture: '🌳' }), w('spat', ['s', 'p', 'a', 't'])];

function world(overrides: Partial<World['units'][number]> = {}): World {
  return {
    id: 1, slug: 'meadow', title: 'Meadow', level: 'basic',
    units: [{ id: 'w1-u01', title: 'satp', focus: ['s', 'a', 't', 'p'], words: sixWords, nonsense: [],
      heartWords: [], sentences: [], games: ['sound-pop', 'sound-slide'], ...overrides }],
    storybook: { title: 'Pat', pages: Array.from({ length: 6 }, () => ({ text: 'Pat sat.' })) },
  };
}

const run = (worlds: World[]) => validateCurriculum(worlds, TEST_CATALOG, { requireAllWorlds: false });

describe('validateCurriculum', () => {
  it('checks meaning round words when an affix meaning table is given (polish C3)', () => {
    const unit = { focus: ['s', 'a', 't', 'p', 'un'] };
    expect(validateCurriculum([world(unit)], TEST_CATALOG, { requireAllWorlds: false, affixMeanings: MEANINGS }))
      .toContain('w1-u01: teaches affixes with a meaning (un), so it needs at least 3 meaning words');
    expect(run([world(unit)])).toEqual([]);
  });
  it('accepts a valid world', () => {
    expect(run([world()])).toEqual([]);
  });
  it('flags a word that uses a grapheme not yet taught', () => {
    const errors = run([world({ words: [...sixWords.slice(0, 5), w('ship', ['sh', 'i', 'p'])] })]);
    expect(errors).toContain('w1-u01: word "ship" uses untaught grapheme "sh"');
  });
  it('treats a doubled letter as taught once its single letter is taught', () => {
    const errors = run([world({ words: [...sixWords, w('tapp', ['t', 'a', 'pp'])] })]);
    expect(errors).toEqual([]);
  });
  it('accepts tt when t is taught', () => {
    expect(run([world({ words: [...sixWords, w('satt', ['s', 'a', 'tt'])] })])).toEqual([]);
  });
  it('does not treat ee as taught just because e is taught', () => {
    const errors = run([world({ focus: ['s', 'a', 't', 'p', 'e'], words: [...sixWords, w('seet', ['s', 'ee', 't'])] })]);
    expect(errors).toContain('w1-u01: word "seet" uses untaught grapheme "ee"');
  });
  it('still flags a doubled letter whose single letter is not taught', () => {
    const errors = run([world({ focus: ['s', 'a', 't'], words: [...sixWords.slice(0, 4), w('satt', ['s', 'a', 'tt']), w('sapp', ['s', 'a', 'pp'])] })]);
    expect(errors).toContain('w1-u01: word "sapp" uses untaught grapheme "pp"');
  });
  it('flags a word whose graphemes do not spell it', () => {
    const errors = run([world({ words: [...sixWords.slice(0, 5), w('pats', ['p', 'a', 't'])] })]);
    expect(errors).toContain('w1-u01: word "pats" is spelled "pat" by its graphemes');
  });
  it('reports a word whose graphemes cannot be spelled instead of throwing', () => {
    const errors = run([world({ words: [...sixWords, w('cape', ['c', 'a_e'])] })]);
    expect(errors).toContain('w1-u01: word "cape" cannot be spelled: Split digraph "a_e" needs a following grapheme');
  });
  it('flags a game not allowed at the level', () => {
    const errors = run([world({ games: ['sound-pop', 'syllable-chop'] })]);
    expect(errors).toContain('w1-u01: game "syllable-chop" is not allowed for level basic');
  });
  it('flags word-fishing without nonsense words', () => {
    const errors = run([world({ games: ['sound-pop', 'word-fishing'] })]);
    expect(errors).toContain('w1-u01: word-fishing needs at least 4 nonsense words');
  });
  it('flags storybook tokens that are not decodable yet', () => {
    const bad = world();
    bad.storybook!.pages[0] = { text: 'The ship sat.' };
    expect(run([bad])).toContain('meadow storybook: "the" is not a taught word or heart word');
  });
  it('requires all 8 worlds when asked', () => {
    const errors = validateCurriculum([world()], TEST_CATALOG, { requireAllWorlds: true });
    expect(errors).toContain('curriculum: missing world 2');
  });
  it('flags a unit id out of sequence', () => {
    expect(run([world({ id: 'w1-u02' })])).toContain('w1-u02: expected id w1-u01');
  });
});

describe('rhyme-pond rule', () => {
  const rhymeGames: Unit['games'] = ['sound-pop', 'rhyme-pond'];
  it('accepts two rhyme groups of two words', () => {
    expect(run([world({ games: rhymeGames })])).toEqual([]);
  });
  it('fails when no two groups of two words share a rime', () => {
    const words = [w('at', ['a', 't']), w('pet', ['p', 'e', 't']), w('tip', ['t', 'i', 'p']), w('cap', ['c', 'a', 'p'])];
    const errors = run([world({ games: rhymeGames, words, focus: ['a', 't', 'p', 'c', 'e', 'i'] })]);
    expect(errors).toContain('w1-u01: rhyme-pond needs 2 rhyme groups of 2 words');
  });
  it('skips words with unknown graphemes without throwing', () => {
    const words = [...sixWords, w('zap', ['z', 'a', 'p'])];
    const errors = run([world({ games: rhymeGames, words })]);
    expect(errors).toContain('w1-u01: word "zap" has unknown grapheme "z"');
  });
});

const eightWords = [...sixWords, w('sip', ['s', 'i', 'p']), w('kit', ['k', 'i', 't'])];
const baseUnit: Unit = {
  id: 'w4-u01', title: 'base', focus: ['c', 'k', 't', 'p', 's', 'a', 'i'], words: eightWords, nonsense: [],
  heartWords: [], sentences: [], games: ['sound-pop', 'sound-slide'],
};
const sortWords = [w('cap', ['c', 'a', 'p']), w('sap', ['s', 'a', 'p']), w('cat', ['c', 'a', 't']), w('tap', ['t', 'a', 'p']),
  w('tip', ['t', 'i', 'p']), w('sip', ['s', 'i', 'p']), w('kit', ['k', 'i', 't']), w('pit', ['p', 'i', 't'])];

function sortUnit(overrides: Partial<Unit> = {}): Unit {
  return {
    id: 'w4-u02', title: 'sort', focus: ['a', 'i'], words: sortWords, nonsense: [], heartWords: [],
    sentences: [], games: ['sorting-baskets', 'sound-pop'], ...overrides,
  };
}

function midWorld(units: Unit[]): World {
  return {
    id: 4, slug: 'mid', title: 'Mid', level: 'intermediate', units,
    storybook: { title: 'Cap', pages: Array.from({ length: 6 }, () => ({ text: 'Cap sap.' })) },
  };
}

describe('sorting-baskets rule', () => {
  it('accepts baskets that each hold one focus grapheme and at least two words', () => {
    expect(run([midWorld([baseUnit, sortUnit()])])).toEqual([]);
  });
  it('fails when a basket holds fewer than two words', () => {
    const words = [sortWords[0], sortWords[1], sortWords[2], sortWords[3], w('at', ['a', 't']),
      w('pat', ['p', 'a', 't']), w('sat', ['s', 'a', 't']), w('tip', ['t', 'i', 'p'])];
    const errors = run([midWorld([baseUnit, sortUnit({ words })])]);
    expect(errors).toContain('w4-u02: sorting-baskets basket "i" needs at least 2 words');
  });
  it('fails when a word holds two focus graphemes', () => {
    const words = [...sortWords.slice(0, 7), w('ai', ['a', 'i'])];
    const errors = run([midWorld([baseUnit, sortUnit({ words })])]);
    expect(errors).toContain('w4-u02: sorting-baskets word "ai" must contain exactly one focus grapheme');
  });
});

describe('sentence-train rule', () => {
  const trainUnit = (sentences: Unit['sentences']) =>
    sortUnit({ games: ['sentence-train', 'sound-pop'], sentences });
  it('accepts three sentences with a valid gap', () => {
    const sentences = [{ text: 'Pat sat.', gap: 1, distractors: ['kit', 'tip'] }, { text: 'Tap sat.', gap: 0, distractors: ['kit', 'sip'] },
      { text: 'Cap sap.', gap: 1, distractors: ['tip', 'sip'] }];
    expect(run([midWorld([baseUnit, trainUnit(sentences)])])).toEqual([]);
  });
  it('rejects a distractor that could fill the gap', () => {
    const sentences = [{ text: 'Pat sat.', gap: 1, distractors: ['kit', 'tip'] }, { text: 'Tap sat.', gap: 0, distractors: ['pat', 'sip'] },
      { text: 'Cap sap.', gap: 1, distractors: ['tip', 'sip'] }];
    expect(run([midWorld([baseUnit, trainUnit(sentences)])])).toEqual([
      'w4-u02: sentence 1 distractor "pat" could fit the gap ("pat sat" appears elsewhere)',
    ]);
  });
  it('needs pictured words for sound-slide in basic worlds', () => {
    const bare = sixWords.map(({ text, graphemes }) => ({ text, graphemes }));
    expect(run([world({ words: bare })])).toContain('w1-u01: sound-slide needs 4 words with 2-4 graphemes (with pictures in basic worlds)');
  });
  it('fails when fewer than three sentences have a valid gap', () => {
    const sentences = [{ text: 'Pat sat.' }, { text: 'Tap sat.', gap: 2 }, { text: 'Cap sap.', gap: 5 }];
    const errors = run([midWorld([baseUnit, trainUnit(sentences)])]);
    expect(errors).toContain('w4-u02: sentence-train needs 3 sentences with a valid gap');
  });
});

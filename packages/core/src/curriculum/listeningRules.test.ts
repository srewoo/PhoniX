import { describe, expect, it } from 'vitest';
import type { Unit, World } from '../model/schema';
import { TEST_CATALOG } from './testCatalog';
import { beatCount } from './listening';
import { validateCurriculum } from './validate';

const w = (text: string, graphemes: string[], extra = {}) => ({ text, graphemes, picture: '🐱', ...extra });
/** Six pictured words with different pictures; c-a-t style words so a "blend" unit is valid. */
const words = [w('cat', ['c', 'a', 't'], { picture: '🐱' }), w('pat', ['p', 'a', 't'], { picture: '🫳' }), w('sit', ['s', 'i', 't'], { picture: '🪑' }),
  w('pet', ['p', 'e', 't'], { picture: '🐕' }), w('kip', ['k', 'i', 'p'], { picture: '😴' }), w('sap', ['s', 'a', 'p'], { picture: '🌳' }),
  w('tap', ['t', 'a', 'p'], { picture: '🚰' }), w('sat', ['s', 'a', 't'], { picture: '💺' })];

const unit = (over: Partial<Unit> = {}): Unit => ({
  id: 'w0-u01', title: 'Rhyme time', focus: [], words, nonsense: [], heartWords: [], sentences: [], games: ['sound-talk', 'sound-talk'],
  listen: { kind: 'blend' }, ...over,
});
const world = (u: Unit, id = 0): World => ({ id, slug: 'listening-land', title: 'Listening Land', level: 'basic', units: [u] });
const run = (u: Unit) => validateCurriculum([world(u)], TEST_CATALOG, { requireAllWorlds: false });

describe('Listening Land rules', () => {
  it('accepts a valid blend unit, with no graphemes taught and no focus', () => {
    expect(run(unit())).toEqual([]);
  });
  it('does not count its words as taught, so a later world cannot use them', () => {
    const later: World = { id: 1, slug: 'meadow', title: 'Meadow', level: 'basic', storybook: { title: 'Pat', pages: Array.from({ length: 6 }, () => ({ text: 'Cat sat.' })) },
      units: [{ id: 'w1-u01', title: 's a t', focus: ['s', 'a', 't'], words: [w('sat', ['s', 'a', 't']), w('at', ['a', 't']), w('sit', ['s', 'i', 't']), w('as', ['a', 's']), w('tat', ['t', 'a', 't']), w('tas', ['t', 'a', 's'])],
        nonsense: [], heartWords: [], sentences: [], games: ['sound-pop', 'sound-pop'] }] };
    const errors = validateCurriculum([world(unit()), later], TEST_CATALOG, { requireAllWorlds: false });
    expect(errors.some((e) => e.includes('"cat" is not a taught word'))).toBe(true);
  });
  it('still checks that graphemes spell the word', () => {
    expect(run(unit({ words: [...words.slice(1), w('cat', ['c', 'a', 'p'])] }))).toContain('w0-u01: word "cat" is spelled "cap" by its graphemes');
  });
  it('needs a picture on every word, a listen block, an empty focus and the matching game', () => {
    expect(run(unit({ words: [...words.slice(1), { text: 'cat', graphemes: ['c', 'a', 't'] }] }))).toContain('w0-u01: word "cat" needs a picture (nothing is read in Listening Land)');
    expect(run(unit({ listen: undefined }))).toContain('w0-u01: a Listening Land unit needs "listen"');
    expect(run(unit({ focus: ['s'] }))).toContain('w0-u01: Listening Land teaches no graphemes, so focus must be empty');
    expect(run(unit({ games: ['sound-talk', 'i-spy'] })).some((e) => e.includes('games must be ["sound-talk", "sound-talk"]'))).toBe(true);
    expect(run(unit({ games: ['sound-pop', 'sound-pop'], listen: { kind: 'blend' } })).some((e) => e.includes('games must be'))).toBe(true);
  });
  it('sound talk words must be three sounds: consonant, vowel, consonant', () => {
    expect(run(unit({ words: [...words.slice(1), w('spat', ['s', 'p', 'a', 't'])] }))).toContain('w0-u01: sound talk word "spat" must be 3 sounds (consonant, vowel, consonant)');
  });
  it('rhyme groups: at least 6, every member a unit word, no word twice, no word left out', () => {
    const groups = [['cat', 'pat'], ['sit', 'kip'], ['pet', 'sap'], ['tap', 'sat']];
    const errors = run(unit({ games: ['rhyme-time', 'rhyme-time'], listen: { kind: 'rhyme', rhymes: groups } }));
    expect(errors).toContain('w0-u01: rhyme unit needs at least 6 rhyme groups');
    const bad = run(unit({ games: ['rhyme-time', 'rhyme-time'], listen: { kind: 'rhyme', rhymes: [...groups, ['cat', 'dog'], ['x1', 'x2'], ['y1', 'y2']] } }));
    expect(bad).toContain('w0-u01: rhyme word "dog" is not one of the unit\'s words');
    expect(bad).toContain('w0-u01: rhyme word "cat" is in two groups');
  });
  it('beats: every word needs a count, at least 3 words for each of 1, 2 and 3 beats, never more than 3, syllables win', () => {
    const base = (extra: (i: number) => object) => words.map((x, i) => ({ ...x, ...extra(i) }));
    const ok = base((i) => ({ beats: (i % 3) + 1 }));
    const opts = { games: ['clap-beats', 'clap-beats'] as Unit['games'], listen: { kind: 'beats' as const } };
    expect(run(unit({ ...opts, words: [...ok, w('cap', ['c', 'a', 'p'], { beats: 3, picture: '🧢' })] })).filter((e) => e.includes('beat'))).toEqual([]);
    expect(run(unit({ ...opts, words: base(() => ({})) })).filter((e) => e.includes('has no beat count'))).toHaveLength(words.length);
    expect(run(unit({ ...opts, words: base((i) => ({ beats: i === 0 ? 4 : (i % 3) + 1 })) }))).toContain('w0-u01: word "cat" has more than 3 beats');
    expect(run(unit({ ...opts, words: base((i) => ({ beats: (i % 3) + 1, ...(i === 1 ? { syllables: ['pa', 'at', 'x'], beats: 2 } : {}) })) }))).toContain('w0-u01: word "pat" beats 2 disagrees with its syllables');
    expect(run(unit({ ...opts, words: base(() => ({ beats: 1 })) }))).toContain('w0-u01: needs at least 3 words with 2 beat(s)');
  });
  it('I spy: sounds must be consonants, at least 3, and the unit needs 12 pictured words', () => {
    const errors = run(unit({ games: ['i-spy', 'i-spy'], listen: { kind: 'spy', sounds: ['s', 'a'] } }));
    expect(errors).toContain('w0-u01: I spy sound "a" must be a consonant grapheme');
    expect(errors).toContain('w0-u01: I spy needs at least 3 sounds');
    expect(errors).toContain('w0-u01: I spy needs at least 12 pictured words');
  });
  it('only world 0 units may carry listen, and world 0 has exactly 4 units when all worlds are required', () => {
    const elsewhere = validateCurriculum([{ ...world(unit({ id: 'w1-u01' }), 1) }], TEST_CATALOG, { requireAllWorlds: false });
    expect(elsewhere).toContain('w1-u01: only world 0 units may have "listen"');
    expect(validateCurriculum([world(unit())], TEST_CATALOG, { requireAllWorlds: true })).toContain('listening-land: expected 4 units, found 1');
  });
  it('beatCount uses the stored syllables first, else the explicit beats', () => {
    expect(beatCount({ syllables: ['rab', 'bit'] })).toBe(2);
    expect(beatCount({ beats: 3 })).toBe(3);
    expect(beatCount({})).toBeUndefined();
  });
});

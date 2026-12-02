import { describe, expect, it } from 'vitest';
import { createRng } from '../util/rng';
import type { Unit, Word } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';
import { createCheckRedo, createLesson, LessonStateSchema, nextStep, type LessonState } from './lesson';
import { HUNT_MAX, HUNT_MIN, pickHuntRounds } from './hunt';

const g = (id: string, kind: 'vowel' | 'consonant', phoneme: string, display = id) => [id, { id, display, kind, phoneme }] as const;
const catalog: GraphemeCatalog = new Map([
  g('p', 'consonant', 'p'), g('s', 'consonant', 's'), g('c', 'consonant', 'k'), g('k', 'consonant', 'k'), g('ck', 'consonant', 'k'),
  g('t', 'consonant', 't'), g('n', 'consonant', 'n'), g('sh', 'consonant', 'sh'), g('a', 'vowel', 'ae'), g('i', 'vowel', 'ih'),
  g('o', 'vowel', 'o'), g('l', 'consonant', 'l'),
]);
const w = (text: string, graphemes: string[], picture: string | undefined): Word => ({ text, graphemes, picture });
const WORDS: Word[] = [
  w('pig', ['p', 'i', 'g'], '🐷'), w('pan', ['p', 'a', 'n'], '🍳'), w('pot', ['p', 'o', 't'], '🍲'), w('sun', ['s', 'u', 'n'], '☀️'),
  w('cat', ['c', 'a', 't'], '🐱'), w('kit', ['k', 'i', 't'], '🪁'), w('net', ['n', 'e', 't'], '🥅'), w('ship', ['sh', 'i', 'p'], '🚢'),
  w('spot', ['s', 'p', 'o', 't'], '📍'), w('lip', ['l', 'i', 'p'], '👄'), w('tin', ['t', 'i', 'n'], '🥫'), w('nap', ['n', 'a', 'p'], '😴'),
];
const unit = (focus: string[], words: Word[] = WORDS): Unit => ({
  id: 'w1-u03', title: 'x', focus, words, nonsense: [], heartWords: [], sentences: [], games: ['sound-pop', 'build-a-word'],
} as Unit);
const pick = (focus: string[], words: Word[] = WORDS, seed = 1) => pickHuntRounds({ unit: unit(focus, words), catalog, rng: createRng(seed) });
const phonemeOf = (id: string) => catalog.get(id)?.phoneme;

describe('pickHuntRounds: pictures with another name', () => {
  it('leaves out a word whose other name would flip the answer, for that sound only', () => {
    const alts = new Map([['pig', ['b']], ['sun', ['p']]]); // "piggy bank"-like rival names, just for the test
    for (let seed = 1; seed <= 30; seed++) {
      for (const r of pickHuntRounds({ unit: unit(['p', 's']), catalog, pictureAlts: alts, rng: createRng(seed) })) {
        if (r.word === 'pig') expect(r.yes).toBe(false); // a rival name starting with b: never a yes for p
        if (r.word === 'sun') expect(r.sound).not.toBe('s'); // rival p: never asked about s as a yes; a no for p is flipped too
        if (r.word === 'sun') expect(r.sound).not.toBe('p'); // rival p flips a "no" for p
      }
    }
  });
});

describe('pickHuntRounds', () => {
  it('builds 4 to 6 rounds, about half yes, from the unit\'s consonant sounds', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rounds = pick(['p', 'a']); // a is a vowel: never asked about
      expect(rounds.length).toBeGreaterThanOrEqual(HUNT_MIN);
      expect(rounds.length).toBeLessThanOrEqual(HUNT_MAX);
      const yes = rounds.filter((r) => r.yes).length;
      expect(Math.abs(yes - (rounds.length - yes))).toBeLessThanOrEqual(2);
      expect(rounds.every((r) => r.sound === 'p')).toBe(true);
    }
  });
  it('a yes word really starts with the sound; a no word clearly does not (not ship for /s/, not spot for /p/)', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const r of pick(['s', 'p'], WORDS, seed)) {
        const word = WORDS.find((x) => x.text === r.word) as Word;
        expect(r.first).toBe(word.graphemes[0]);
        if (r.yes) expect(phonemeOf(r.first)).toBe(phonemeOf(r.sound));
        else {
          expect(word.graphemes.map((id) => phonemeOf(id))).not.toContain(phonemeOf(r.sound)); // not anywhere in the word
          expect(['ship', 'spot'].includes(r.word) && r.sound === 's').toBe(false);
          expect(r.word === 'spot' && r.sound === 'p').toBe(false);
        }
      }
    }
  });
  it('treats c and k as one sound: kit is never a no for c, cat never a no for k', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const r of pick(['c', 'k', 'ck'], WORDS, seed)) {
        if (!r.yes) expect(['cat', 'kit']).not.toContain(r.word);
        expect(r.sound).not.toBe('ck'); // ck never starts a word
      }
    }
  });
  it('never repeats a word or a picture within a hunt', () => {
    const rounds = pick(['p', 's', 'n', 't']);
    expect(new Set(rounds.map((r) => r.word)).size).toBe(rounds.length);
    expect(new Set(rounds.map((r) => r.picture)).size).toBe(rounds.length);
  });
  it('uses only words with a picture', () => {
    const noPics = WORDS.map((x) => ({ ...x, picture: undefined }));
    expect(pick(['p'], noPics)).toEqual([]);
    const some = pickHuntRounds({ unit: unit(['p'], noPics), catalog, pictures: new Map(WORDS.map((x) => [x.text, x.picture as string])), rng: createRng(1) });
    expect(some.length).toBeGreaterThanOrEqual(HUNT_MIN);
  });
  it('skips units with no consonant sound, a consonant that starts no word, or too few pictured words', () => {
    expect(pick(['a', 'i'])).toEqual([]);
    expect(pick(['ck'])).toEqual([]);
    expect(pick(['p'], WORDS.slice(0, 4))).toEqual([]);
  });
  it('is deterministic for a seed', () => {
    expect(pick(['p', 's'], WORDS, 5)).toEqual(pick(['p', 's'], WORDS, 5));
  });
});

describe('the hunt step in a lesson', () => {
  const input = () => ({ unit: unit(['p', 'a']), catalog, taughtGraphemes: ['p', 'a'], knownWords: WORDS.map((x) => x.text), rng: createRng(3) });
  const make = (): LessonState => createLesson({ ...input(), dueItemIds: [], now: 1 });

  it('is built with the lesson and comes right after meet, before the first game', () => {
    const lesson = make();
    expect(lesson.hunt?.length).toBeGreaterThanOrEqual(HUNT_MIN);
    expect(nextStep({ ...lesson, step: 'meet' }).step).toBe('hunt');
    expect(nextStep({ ...lesson, step: 'hunt' }).step).toBe('game1');
  });
  it('is skipped when the lesson has none (no hunt, or an empty one)', () => {
    const lesson = make();
    expect(nextStep({ ...lesson, step: 'meet', hunt: [] }).step).toBe('game1');
    const { hunt: _hunt, ...old } = lesson;
    expect(nextStep({ ...old, step: 'meet' }).step).toBe('game1');
  });
  it('does not change the rounds the lesson already built (warm-up, check)', () => {
    const a = make();
    const b = createLesson({ ...input(), unit: unit(['p', 'a']), dueItemIds: [], now: 1 });
    expect(b.check).toEqual(a.check);
    expect(b.warmup).toEqual(a.warmup);
  });
  it('is never part of a check-only redo', () => {
    expect(createCheckRedo({ ...input(), now: 1 }).hunt).toBeUndefined();
  });
  it('survives a save/load round trip, and a lesson saved before it existed still loads', () => {
    const lesson = make();
    expect(LessonStateSchema.parse(JSON.parse(JSON.stringify(lesson)))).toEqual(lesson);
    const { hunt: _hunt, ...old } = lesson;
    const loaded = LessonStateSchema.parse({ ...JSON.parse(JSON.stringify(old)), step: 'meet' });
    expect(loaded.hunt).toBeUndefined();
    expect(nextStep(loaded as LessonState).step).toBe('game1');
    expect(LessonStateSchema.parse({ ...JSON.parse(JSON.stringify(lesson)), step: 'hunt' }).step).toBe('hunt'); // resume at the hunt
  });
  it('rejects a malformed hunt round', () => {
    const lesson = JSON.parse(JSON.stringify(make()));
    lesson.hunt[0].yes = 'maybe';
    expect(() => LessonStateSchema.parse(lesson)).toThrow();
  });
});

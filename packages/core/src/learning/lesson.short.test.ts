import { describe, expect, it } from 'vitest';
import { createRng } from '../util/rng';
import type { Unit, Word } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';
import { createLesson, LessonStateSchema, nextStep, SHORT_HUNT_MAX, type LessonState } from './lesson';
import { shortLessonsOn } from '../progress/schema';

const g = (id: string, kind: 'vowel' | 'consonant', phoneme: string) => [id, { id, display: id, kind, phoneme }] as const;
const catalog: GraphemeCatalog = new Map([
  g('p', 'consonant', 'p'), g('s', 'consonant', 's'), g('t', 'consonant', 't'), g('n', 'consonant', 'n'), g('l', 'consonant', 'l'),
  g('a', 'vowel', 'ae'), g('i', 'vowel', 'ih'), g('o', 'vowel', 'o'),
]);
const w = (text: string, graphemes: string[], picture: string): Word => ({ text, graphemes, picture });
const WORDS: Word[] = [
  w('pig', ['p', 'i', 'g'], '🐷'), w('pan', ['p', 'a', 'n'], '🍳'), w('pot', ['p', 'o', 't'], '🍲'), w('sun', ['s', 'u', 'n'], '☀️'),
  w('lip', ['l', 'i', 'p'], '👄'), w('tin', ['t', 'i', 'n'], '🥫'), w('nap', ['n', 'a', 'p'], '😴'), w('net', ['n', 'e', 't'], '🥅'),
];
const unit = { id: 'w1-u05', title: 'x', focus: ['p', 'a'], words: WORDS, nonsense: [], heartWords: [], sentences: [], games: ['sound-pop', 'build-a-word'] } as Unit;
const make = (short?: boolean): LessonState => createLesson({
  unit, catalog, taughtGraphemes: ['p', 'a', 's', 't', 'n'], knownWords: WORDS.map((x) => x.text), rng: createRng(3), dueItemIds: [], now: 1,
  completedFocus: [['s'], ['t'], ['n'], ['l']], ...(short === undefined ? {} : { short }),
});

describe('short lessons', () => {
  it('a normal lesson is unchanged: no flag, up to 6 hunt rounds, both games', () => {
    const lesson = make();
    expect(lesson.short).toBeUndefined();
    expect(make(false)).toEqual(lesson);
    expect(nextStep({ ...lesson, step: 'game1' }).step).toBe('game2');
  });
  it('a short lesson is marked, has at most 4 balanced hunt rounds, and skips the second game', () => {
    let withHunt = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const lesson = createLesson({ unit, catalog, taughtGraphemes: ['p', 'a'], knownWords: WORDS.map((x) => x.text), rng: createRng(seed), dueItemIds: [], now: 1, short: true,
        completedFocus: [['s'], ['t'], ['n']] });
      expect(lesson.short).toBe(true);
      const hunt = lesson.hunt ?? [];
      expect(hunt.length).toBeLessThanOrEqual(SHORT_HUNT_MAX);
      if (hunt.length > 0) {
        withHunt++;
        expect(hunt.filter((r) => r.yes).length).toBeGreaterThanOrEqual(2);
        expect(hunt.filter((r) => !r.yes).length).toBeGreaterThanOrEqual(2);
      }
      expect(nextStep({ ...lesson, step: 'game1' }).step).toBe('check');
    }
    expect(withHunt).toBeGreaterThan(0);
  });
  it('keeps meet and the five-question check as in a normal lesson', () => {
    const full = make();
    const short = make(true);
    expect(short.check).toEqual(full.check);
    expect(short.check).toHaveLength(5);
    expect(short.speed).toEqual(full.speed);
    expect(nextStep({ ...short, step: 'meet' }).step).toBe(short.hunt && short.hunt.length > 0 ? 'hunt' : 'game1');
  });
  it('keeps its shape when saved, loaded and resumed; a lesson saved before short lessons existed loads as a full lesson', () => {
    const short = make(true);
    const loaded = LessonStateSchema.parse({ ...JSON.parse(JSON.stringify(short)), step: 'game1' }) as LessonState;
    expect(loaded.short).toBe(true);
    expect(nextStep(loaded).step).toBe('check');
    const { short: _s, ...old } = short;
    const oldLoaded = LessonStateSchema.parse({ ...JSON.parse(JSON.stringify(old)), step: 'game1' }) as LessonState;
    expect(oldLoaded.short).toBeUndefined();
    expect(nextStep(oldLoaded).step).toBe('game2');
  });
});

describe('shortLessonsOn', () => {
  it('follows the level until a grown-up chooses', () => {
    expect(shortLessonsOn({ level: 'basic' })).toBe(true);
    expect(shortLessonsOn({ level: 'intermediate' })).toBe(false);
    expect(shortLessonsOn({ level: 'advanced' })).toBe(false);
    expect(shortLessonsOn({ level: 'basic', shortLessons: false })).toBe(false);
    expect(shortLessonsOn({ level: 'advanced', shortLessons: true })).toBe(true);
  });
});

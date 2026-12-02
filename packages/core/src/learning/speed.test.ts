import { describe, expect, it } from 'vitest';
import { TEST_CATALOG } from '../curriculum/testCatalog';
import { createRng } from '../util/rng';
import { createLesson, LessonStateSchema, nextStep } from './lesson';
import { pickSpeedSounds, SPEED_MAX, SPEED_RECENT } from './speed';
import type { GraphemeCatalog } from '../model/types';

const catalog: GraphemeCatalog = new Map([
  ...[...'abcdefghijklmnopqrst'].map((c) => [c, { id: c, display: c, kind: c === 'a' || c === 'e' ? 'vowel' : 'consonant', phoneme: `p-${c}` }] as const),
  ['un', { id: 'un', display: 'un', kind: 'morpheme', phoneme: null, say: 'un' }],
] as never);
const pick = (currentFocus: string[], completedFocus: string[][] = [], seed = 1) =>
  pickSpeedSounds({ currentFocus, completedFocus, catalog, rng: createRng(seed) });

describe('pickSpeedSounds', () => {
  it('reviews completed units only, newest first, and never drills the current unit', () => {
    expect(pick(['a', 'b'], [['c'], ['d', 'e']])).toEqual(['c', 'd', 'e']);
    expect(pick(['a', 'b'], [['c', 'd', 'e']])).not.toContain('a');
  });
  it('gives nothing on a first lesson (nothing completed) or with fewer than 3 taught sounds', () => {
    expect(pick(['a', 'b', 'c'])).toEqual([]);
    expect(pick(['a'], [['b', 'c']])).toEqual([]);
    expect(pick(['a'], [['b', 'b'], ['c']])).toEqual([]);
  });
  it('gives nothing when the current unit has no letter sounds, even if earlier units had many', () => {
    expect(pick([], [['a', 'b', 'c', 'd']])).toEqual([]);
    expect(pick(['un'], [['a', 'b', 'c', 'd']])).toEqual([]);
  });
  it('drops morphemes and unknown ids from earlier units', () => {
    expect(pick(['t'], [['un', 'zz', 'b', 'c', 'd']])).toEqual(['b', 'c', 'd']);
  });
  it('lists a repeated sound once', () => {
    expect(pick(['t'], [['b', 'c'], ['b', 'd']])).toEqual(['b', 'c', 'd']);
  });
  it('keeps one spelling per phoneme (newest), but different phonemes that look alike stay apart', () => {
    const cat: GraphemeCatalog = new Map([
      ...catalog,
      ['k', { id: 'k', display: 'k', kind: 'consonant', phoneme: 'k' }],
      ['c', { id: 'c', display: 'c', kind: 'consonant', phoneme: 'k' }],
      ['ck', { id: 'ck', display: 'ck', kind: 'consonant', phoneme: 'k' }],
      ['th', { id: 'th', display: 'th', kind: 'consonant', phoneme: 'th' }],
      ['th-v', { id: 'th-v', display: 'th', kind: 'consonant', phoneme: 'dh' }],
    ] as never);
    const got = pickSpeedSounds({ currentFocus: ['t'], completedFocus: [['ck', 'a'], ['c', 'k'], ['th', 'th-v']], catalog: cat, rng: createRng(1) });
    expect(got).toEqual(['ck', 'a', 'th', 'th-v']);
  });
  it('caps at 8: keeps the newest, fills the rest from older ones at random, never repeating', () => {
    const older = [['a', 'b'], ['c', 'd', 'e'], ['f', 'g', 'h'], ['i', 'j', 'k', 'l']];
    const a = pick(['t'], older, 1);
    expect(a).toHaveLength(SPEED_MAX);
    expect(a.slice(0, SPEED_RECENT)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(new Set(a).size).toBe(SPEED_MAX);
    expect(a.slice(SPEED_RECENT).every((id) => 'fghijkl'.includes(id))).toBe(true);
    expect([1, 2, 3, 4, 5, 6].some((seed) => pick(['t'], older, seed).join() !== a.join())).toBe(true);
  });
});

describe('speed step in the lesson', () => {
  const unit = {
    id: 'w1-u03', title: 'x', focus: ['a', 'b', 'c'], nonsense: [], heartWords: [], sentences: [],
    games: ['sound-pop', 'sound-slide'] as ['sound-pop', 'sound-slide'],
    words: ['ab', 'ac', 'ba', 'bc', 'ca', 'cb'].map((text) => ({ text, graphemes: text.split('') })),
  };
  const base = { unit, catalog, taughtGraphemes: ['a', 'b', 'c'], knownWords: [], rng: createRng(3), now: 0, dueItemIds: [] };
  it('is the first step, stored on the lesson, and the next step skips an empty warm-up', () => {
    const s = createLesson({ ...base, completedFocus: [['d', 'e', 'f']] });
    expect(s.step).toBe('speed');
    expect(s.speed).toEqual(['d', 'e', 'f']);
    expect(nextStep(s).step).toBe('meet');
  });
  it('is left out when the unit has no letter sounds', () => {
    const s = createLesson({ ...base, unit: { ...unit, focus: ['un'] }, completedFocus: [['d', 'e', 'f']] });
    expect(s.speed).toEqual([]);
    expect(s.step).toBe('meet');
  });
  it('does not change the rounds the lesson builds', () => {
    const withSpeed = createLesson({ ...base, rng: createRng(5), completedFocus: [['d', 'e', 'f']] });
    const without = createLesson({ ...base, rng: createRng(5) });
    expect(withSpeed.check).toEqual(without.check);
    expect(withSpeed.warmup).toEqual(without.warmup);
  });
  it('survives a save, and a lesson saved before the step existed still loads', () => {
    const s = createLesson({ ...base, completedFocus: [['d', 'e', 'f']] });
    expect(LessonStateSchema.parse(JSON.parse(JSON.stringify(s)))).toEqual(s);
    const { speed: _speed, ...old } = s;
    const loaded = LessonStateSchema.parse({ ...JSON.parse(JSON.stringify(old)), step: 'warmup' });
    expect(loaded.speed).toBeUndefined();
    expect(loaded.step).toBe('warmup');
    expect(nextStep(loaded).step).toBe('meet');
  });
});

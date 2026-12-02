import { describe, expect, it } from 'vitest';
import { TEST_CATALOG } from '../curriculum/testCatalog';
import { createRng } from '../util/rng';
import { checkScore, createCheckRedo, createLesson, LessonStateSchema, logAnswer, nextStep, restartCheck } from './lesson';

const unit = {
  id: 'w1-u01', title: 'satp', focus: ['s', 'a', 't', 'p'], nonsense: [], heartWords: [], sentences: [],
  games: ['sound-pop', 'sound-slide'] as ['sound-pop', 'sound-slide'],
  words: ['at', 'sat', 'pat', 'tap', 'sap', 'spat'].map((text) => ({ text, graphemes: text.split('') })),
};
const base = { unit, catalog: TEST_CATALOG, taughtGraphemes: ['s', 'a', 't', 'p', 'i'], knownWords: [], rng: createRng(9), now: 0 };

describe('lesson', () => {
  it('skips warm-up when nothing is due', () => {
    // Nothing completed yet means no speed sounds either: a first lesson opens at the meet card.
    const s = createLesson({ ...base, dueItemIds: [] });
    expect(s.step).toBe('meet');
  });
  it('starts with warm-up when items are due', () => {
    const s = createLesson({ ...base, dueItemIds: ['g:i'] });
    expect(s.step).toBe('warmup');
    expect(s.warmup[0]?.itemId).toBe('g:i');
  });
  it('builds a five item check', () => {
    expect(createLesson({ ...base, dueItemIds: [] }).check).toHaveLength(5);
  });
  it('walks the steps in order and stops at reward', () => {
    let s = createLesson({ ...base, dueItemIds: ['g:i'] });
    const seen = [s.step];
    for (let i = 0; i < 6; i++) { s = nextStep(s); seen.push(s.step); }
    expect(seen).toEqual(['warmup', 'meet', 'game1', 'game2', 'check', 'reward', 'reward']);
  });
  it('walks speed first when earlier units taught enough sounds', () => {
    let s = createLesson({ ...base, dueItemIds: [], completedFocus: [['i', 'p', 's']] });
    const seen = [s.step];
    for (let i = 0; i < 3; i++) { s = nextStep(s); seen.push(s.step); }
    expect(seen).toEqual(['speed', 'meet', 'game1', 'game2']);
  });
  it('scores only the first attempt of each check item', () => {
    let s = createLesson({ ...base, dueItemIds: [] });
    while (s.step !== 'check') s = nextStep(s);
    const [first, ...rest] = s.check;
    s = logAnswer(s, first!.itemId, false);
    s = logAnswer(s, first!.itemId, true);
    for (const r of rest) s = logAnswer(s, r.itemId, true);
    expect(checkScore(s)).toEqual({ correct: 4, total: 5, mastered: true });
  });
});

describe('doing the check again', () => {
  it('a restarted check is scored only from the restart, keeps earlier answers for review, and bumps the run', () => {
    let s = createLesson({ ...base, dueItemIds: [] });
    while (s.step !== 'check') s = nextStep(s);
    for (const r of s.check) s = logAnswer(s, r.itemId, false);
    const fresh = createLesson({ ...base, rng: createRng(10), dueItemIds: [] }).check;
    s = restartCheck(s, fresh);
    expect(s).toMatchObject({ step: 'check', checkFrom: 5, checkRun: 1 });
    expect(s.check).toBe(fresh);
    expect(checkScore(s).correct).toBe(0);
    for (const r of s.check) s = logAnswer(s, r.itemId, true);
    expect(checkScore(s)).toEqual({ correct: 5, total: 5, mastered: true });
    expect(s.log).toHaveLength(10);
    expect(restartCheck(s, fresh).checkRun).toBe(2);
  });
  it('a check redo starts at the check with fresh rounds, an empty log, and survives a save', () => {
    const s = createCheckRedo({ ...base, now: 42 });
    expect(s).toMatchObject({ unitId: 'w1-u01', step: 'check', warmup: [], meaning: [], log: [], startedAt: 42, checkOnly: true });
    expect(s.check).toHaveLength(5);
    expect(nextStep(s).step).toBe('reward');
    expect(LessonStateSchema.parse(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});

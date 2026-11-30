import { describe, expect, it } from 'vitest';
import { TEST_CATALOG } from '../curriculum/testCatalog';
import { createRng } from '../util/rng';
import { checkScore, createLesson, logAnswer, nextStep } from './lesson';

const unit = {
  id: 'w1-u01', title: 'satp', focus: ['s', 'a', 't', 'p'], nonsense: [], heartWords: [], sentences: [],
  games: ['sound-pop', 'sound-slide'] as ['sound-pop', 'sound-slide'],
  words: ['at', 'sat', 'pat', 'tap', 'sap', 'spat'].map((text) => ({ text, graphemes: text.split('') })),
};
const base = { unit, catalog: TEST_CATALOG, taughtGraphemes: ['s', 'a', 't', 'p', 'i'], knownWords: [], rng: createRng(9), now: 0 };

describe('lesson', () => {
  it('skips warm-up when nothing is due', () => {
    expect(createLesson({ ...base, dueItemIds: [] }).step).toBe('meet');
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

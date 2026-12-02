import { describe, expect, it } from 'vitest';
import { createRng } from '../util/rng';
import { checkScore, createLesson, LessonStateSchema, logAnswer, nextStep, type LessonState } from './lesson';
import { CATALOG, MEANINGS, UNIT } from './meaningFixture';

const input = {
  unit: UNIT, catalog: CATALOG, taughtGraphemes: ['s', 'a', 't', 'p', 'i', 'e', 'un', 're'], knownWords: [], rng: createRng(5), now: 0,
  dueItemIds: [], level: 'advanced' as const, affixMeanings: MEANINGS,
};

const walk = (s: LessonState): string[] => {
  const seen = [s.step];
  let cur = s;
  while (cur.step !== 'reward') { cur = nextStep(cur); seen.push(cur.step); }
  return seen;
};

describe('lesson meaning step (polish C3)', () => {
  it('a prefix/suffix unit gets a meaning step after the games, and one meaning item in the check', () => {
    const s = createLesson(input);
    expect(s.meaning).toHaveLength(4);
    expect(s.meaning.every((r) => r.display === 'meaning')).toBe(true);
    const inCheck = s.check.filter((r) => r.itemId.startsWith('m:'));
    expect(inCheck).toHaveLength(1);
    expect(s.meaning.map((r) => r.itemId)).not.toContain(inCheck[0]?.itemId);
    expect(s.check).toHaveLength(5);
    expect(walk(s)).toEqual(['meet', 'game1', 'game2', 'meaning', 'check', 'reward']);
  });
  it('other units skip the meaning step', () => {
    const s = createLesson({ ...input, unit: { ...UNIT, focus: ['s', 'a'], meanings: [] } });
    expect(s.meaning).toEqual([]);
    expect(walk(s)).toEqual(['meet', 'game1', 'game2', 'check', 'reward']);
    expect(createLesson({ ...input, affixMeanings: undefined }).meaning).toEqual([]);
  });
  it('meaning step answers do not count toward the check score', () => {
    let s = createLesson(input);
    while (s.step !== 'meaning') s = nextStep(s);
    s = logAnswer(s, s.meaning[0]!.itemId, false);
    s = nextStep(s);
    for (const r of s.check) s = logAnswer(s, r.itemId, true);
    expect(checkScore(s)).toEqual({ correct: 5, total: 5, mastered: true });
  });
  it('resumes a stored lesson saved before the meaning step existed', () => {
    const s = createLesson(input);
    const { meaning: _drop, ...old } = s;
    const parsed = LessonStateSchema.parse(JSON.parse(JSON.stringify(old)));
    expect(parsed.meaning).toEqual([]);
    expect(LessonStateSchema.parse(JSON.parse(JSON.stringify(s))).meaning[0]?.phrases).toBeDefined();
  });
});

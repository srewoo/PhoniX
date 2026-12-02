import { describe, expect, it } from 'vitest';
import { createRng } from '../util/rng';
import type { Unit, Word } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';
import { applyLessonResult } from '../progress/apply';
import { emptyProgress } from '../progress/schema';
import { checkScore, createCheckRedo, createLesson, CHECK_SIZE, LessonStateSchema, logAnswer, nextStep, type LessonState } from './lesson';

const catalog: GraphemeCatalog = new Map([
  ['c', { id: 'c', display: 'c', kind: 'consonant', phoneme: 'k' }], ['a', { id: 'a', display: 'a', kind: 'vowel', phoneme: 'ae' }],
  ['t', { id: 't', display: 't', kind: 'consonant', phoneme: 't' }],
]);
const w = (text: string, graphemes: string[], picture: string): Word => ({ text, graphemes, picture });
const unit = {
  id: 'w0-u03', title: 'Sound talk', focus: [], nonsense: [], heartWords: [], sentences: [], games: ['sound-talk', 'sound-talk'], listen: { kind: 'blend' },
  words: [w('cat', ['c', 'a', 't'], '🐱'), w('tat', ['t', 'a', 't'], '🪡')],
} as Unit;
const input = { unit, catalog, taughtGraphemes: [], knownWords: [], rng: createRng(1), dueItemIds: ['g:s', 'w:sat'], now: 5 };

describe('a Listening Land lesson', () => {
  it('opens at the owl\'s intro with no speed sounds, warm-up (even with items due), hunt, meaning or stored check', () => {
    const lesson = createLesson(input);
    expect(lesson).toMatchObject({ unitId: 'w0-u03', step: 'meet', speed: [], warmup: [], hunt: [], meaning: [], check: [], listen: { checkSize: CHECK_SIZE } });
  });
  it('goes intro, game, check, reward: one game, whether the lesson is short or not', () => {
    for (const short of [false, true]) {
      const steps: string[] = [];
      let lesson: LessonState = createLesson({ ...input, short });
      for (let i = 0; i < 6 && lesson.step !== 'reward'; i++) { steps.push(lesson.step); lesson = nextStep(lesson); }
      expect(steps).toEqual(['meet', 'game1', 'check']);
      expect(lesson.step).toBe('reward');
    }
  });
  it('scores out of the 5 check questions even though the rounds are built by the game, from the first answer to each', () => {
    let lesson: LessonState = { ...createLesson(input), step: 'check' };
    for (const [id, ok] of [['l:a', true], ['l:b', true], ['l:c', true], ['l:d', true], ['l:e', false], ['l:e', true]] as const) lesson = logAnswer(lesson, id, ok);
    expect(checkScore(lesson)).toEqual({ correct: 4, total: 5, mastered: true });
    // Answers given in the game (step game1) never count.
    expect(checkScore(logAnswer({ ...createLesson(input), step: 'game1' }, 'l:a', true))).toMatchObject({ correct: 0, total: 5 });
  });
  it('earns stars and a sticker like any unit, and its l: answers are never reviewed or counted as words read', () => {
    let lesson: LessonState = { ...createLesson(input), step: 'check' };
    for (const id of ['l:a', 'l:b', 'l:c', 'l:d', 'l:e']) lesson = logAnswer(lesson, id, true);
    const score = checkScore(lesson);
    const result = applyLessonResult(emptyProgress('p'), { unitId: 'w0-u03', worldId: 0, correct: score.correct, total: score.total, answers: lesson.log, games: ['sound-talk'], minutes: 3 }, '2026-12-01', { 0: 4 });
    expect(result.stars).toBe(3);
    expect(result.newSticker).toBe(true);
    expect(result.progress.srs).toEqual({});
    expect(result.progress.wordsRead).toBe(0);
  });
  it('a check-only redo of a listening unit is just the check, with the same total', () => {
    const redo = createCheckRedo({ ...input, now: 9 });
    expect(redo).toMatchObject({ step: 'check', checkOnly: true, check: [], listen: { checkSize: CHECK_SIZE } });
    expect(checkScore(redo).total).toBe(CHECK_SIZE);
  });
  it('saves and loads; a lesson saved before Listening Land has no listen field and still loads as an ordinary lesson', () => {
    const lesson = createLesson(input);
    expect(LessonStateSchema.parse(JSON.parse(JSON.stringify(lesson)))).toEqual(lesson);
    const old = { unitId: 'w1-u01', step: 'game1', warmup: [], meaning: [], check: [], log: [], startedAt: 1 };
    const parsed = LessonStateSchema.parse(old);
    expect(parsed.listen).toBeUndefined();
    expect(nextStep(parsed).step).toBe('game2');
  });
});

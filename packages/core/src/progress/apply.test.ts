import { describe, expect, it } from 'vitest';
import { applyLessonResult } from './apply';
import { emptyProgress } from './schema';

const outcome = {
  unitId: 'w1-u01', worldId: 1, correct: 5, total: 5, minutes: 6,
  answers: [{ itemId: 'g:s', correct: true }, { itemId: 'w:sat', correct: true }, { itemId: 'g:a', correct: false }],
  games: ['sound-pop', 'sound-slide'] as const,
};
const counts = { 1: 1 };

describe('applyLessonResult', () => {
  it('records stars, sticker, play day and SRS for grapheme and word items', () => {
    const r = applyLessonResult(emptyProgress('p1'), { ...outcome, games: [...outcome.games] }, '2026-11-30', counts);
    expect(r.stars).toBe(3);
    expect(r.newSticker).toBe(true);
    expect(r.progress.unitResults['w1-u01']).toEqual({ bestStars: 3, attempts: 1, masteredOn: '2026-11-30', lastScore: { correct: 5, total: 5 } });
    expect(Object.keys(r.progress.srs).sort()).toEqual(['g:a', 'g:s', 'w:sat']);
    expect(r.progress.playDays).toEqual(['2026-11-30']);
    expect(r.progress.lessonsByDay['2026-11-30']).toBe(1);
    expect(r.progress.wordsRead).toBe(1);
  });
  it('keeps the latest check score, and none when nothing was asked', () => {
    const first = applyLessonResult(emptyProgress('p1'), { ...outcome, correct: 4, games: [...outcome.games] }, '2026-11-30', counts);
    expect(first.progress.unitResults['w1-u01']?.lastScore).toEqual({ correct: 4, total: 5 });
    const empty = applyLessonResult(emptyProgress('p1'), { ...outcome, correct: 0, total: 0, answers: [], games: [] }, '2026-11-30', counts);
    expect(empty.progress.unitResults['w1-u01']).not.toHaveProperty('lastScore');
  });
  it('awards the first-world badge when every unit of the world has a result', () => {
    const r = applyLessonResult(emptyProgress('p1'), { ...outcome, games: [...outcome.games] }, '2026-11-30', counts);
    expect(r.newBadges).toContain('first-world');
  });
  it('keeps the best stars and does not re-award the sticker', () => {
    const first = applyLessonResult(emptyProgress('p1'), { ...outcome, games: [...outcome.games] }, '2026-11-30', counts);
    const second = applyLessonResult(first.progress, { ...outcome, correct: 1, games: [...outcome.games] }, '2026-12-01', counts);
    expect(second.progress.unitResults['w1-u01']?.bestStars).toBe(3);
    expect(second.progress.unitResults['w1-u01']?.attempts).toBe(2);
    expect(second.newSticker).toBe(false);
  });
  it('a check-only redo keeps the best stars, reviews its answers, and is not another lesson for the daily goal', () => {
    const first = applyLessonResult(emptyProgress('p1'), { ...outcome, games: [...outcome.games] }, '2026-11-30', counts);
    const answers = [{ itemId: 'g:s', correct: false }];
    const redo = applyLessonResult(first.progress, { ...outcome, correct: 1, answers, games: [], checkOnly: true }, '2026-11-30', counts);
    expect(redo.stars).toBe(1);
    expect(redo.progress.unitResults['w1-u01']).toEqual({ bestStars: 3, attempts: 2, masteredOn: '2026-11-30', lastScore: { correct: 1, total: 5 } });
    expect(redo.progress.lessonsByDay['2026-11-30']).toBe(1);
    expect(redo.progress.srs['g:s']?.box).toBeLessThanOrEqual(first.progress.srs['g:s']?.box ?? 0);
    expect(redo.progress.srs['g:s']).not.toEqual(first.progress.srs['g:s']);
  });
  it('counts each correct word once per lesson', () => {
    const answers = [
      { itemId: 'w:sat', correct: true }, { itemId: 'w:sat', correct: true },
      { itemId: 'w:cat', correct: true }, { itemId: 'w:mat', correct: false },
    ];
    const r = applyLessonResult(emptyProgress('p1'), { ...outcome, answers, games: [...outcome.games] }, '2026-11-30', counts);
    expect(r.progress.wordsRead).toBe(2);
  });
  it('reviews heart words but never nonsense words or sentences', () => {
    const answers = [{ itemId: 'h:the', correct: true }, { itemId: 'n:zop', correct: true }, { itemId: 's:w8-u01.0', correct: false }];
    const r = applyLessonResult(emptyProgress('p1'), { ...outcome, answers, games: [...outcome.games] }, '2026-11-30', counts);
    expect(Object.keys(r.progress.srs)).toEqual(['h:the']);
  });
  it('puts every focus sound and heart word met in the lesson into review, even if no game asked it', () => {
    const r = applyLessonResult(emptyProgress('p1'), {
      ...outcome, games: [...outcome.games], seedItemIds: ['g:s', 'g:a', 'g:t', 'g:p', 'h:the'],
    }, '2026-11-30', counts);
    expect(Object.keys(r.progress.srs).sort()).toEqual(['g:a', 'g:p', 'g:s', 'g:t', 'h:the', 'w:sat']);
    expect(r.progress.srs['g:t']).toEqual({ itemId: 'g:t', box: 1, dueOn: '2026-12-01' });
    expect(r.progress.srs['g:s']?.box).toBe(2);
  });
  it('does not reset a seeded item the child already has in review', () => {
    const first = applyLessonResult(emptyProgress('p1'), { ...outcome, games: [...outcome.games] }, '2026-11-30', counts);
    const again = applyLessonResult(first.progress, { ...outcome, answers: [], games: [...outcome.games], seedItemIds: ['g:s'] }, '2026-12-01', counts);
    expect(again.progress.srs['g:s']).toEqual(first.progress.srs['g:s']);
  });
  it('does not mark mastery below 80 percent', () => {
    const r = applyLessonResult(emptyProgress('p1'), { ...outcome, correct: 3, games: [...outcome.games] }, '2026-11-30', counts);
    expect(r.progress.unitResults['w1-u01']?.masteredOn).toBeNull();
  });
});

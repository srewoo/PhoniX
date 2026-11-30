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
  it('records stars, sticker, play day and SRS for grapheme items only', () => {
    const r = applyLessonResult(emptyProgress('p1'), { ...outcome, games: [...outcome.games] }, '2026-11-30', counts);
    expect(r.stars).toBe(3);
    expect(r.newSticker).toBe(true);
    expect(r.progress.unitResults['w1-u01']).toEqual({ bestStars: 3, attempts: 1, masteredOn: '2026-11-30' });
    expect(Object.keys(r.progress.srs).sort()).toEqual(['g:a', 'g:s']);
    expect(r.progress.playDays).toEqual(['2026-11-30']);
    expect(r.progress.lessonsByDay['2026-11-30']).toBe(1);
    expect(r.progress.wordsRead).toBe(1);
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
  it('counts each correct word once per lesson', () => {
    const answers = [
      { itemId: 'w:sat', correct: true }, { itemId: 'w:sat', correct: true },
      { itemId: 'w:cat', correct: true }, { itemId: 'w:mat', correct: false },
    ];
    const r = applyLessonResult(emptyProgress('p1'), { ...outcome, answers, games: [...outcome.games] }, '2026-11-30', counts);
    expect(r.progress.wordsRead).toBe(2);
  });
  it('does not mark mastery below 80 percent', () => {
    const r = applyLessonResult(emptyProgress('p1'), { ...outcome, correct: 3, games: [...outcome.games] }, '2026-11-30', counts);
    expect(r.progress.unitResults['w1-u01']?.masteredOn).toBeNull();
  });
});

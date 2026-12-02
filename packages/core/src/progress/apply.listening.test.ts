import { describe, expect, it } from 'vitest';
import { CORE_GAME_IDS, GAME_IDS, LISTENING_GAME_IDS } from '../model/games';
import { applyLessonResult } from './apply';
import { emptyProgress, ProgressSchema } from './schema';

const base = { worldId: 1, correct: 5, total: 5, minutes: 3, answers: [] };

describe('Listening Land and the badges', () => {
  it('the four listening games are Basic-only extras: "tried every game" still counts only the ten of worlds 1 to 8', () => {
    expect(LISTENING_GAME_IDS).toHaveLength(4);
    expect(CORE_GAME_IDS).toHaveLength(10);
    expect(GAME_IDS).toHaveLength(14);
    // A child who has never opened Listening Land can still earn the badge.
    const r = applyLessonResult(emptyProgress('p'), { ...base, unitId: 'w1-u01', games: [...CORE_GAME_IDS] }, '2026-12-01', { 1: 10 });
    expect(r.newBadges).toContain('all-games');
  });
  it('playing only the listening games does not earn it', () => {
    const r = applyLessonResult(emptyProgress('p'), { ...base, unitId: 'w0-u01', worldId: 0, games: ['rhyme-time'] }, '2026-12-01', { 0: 4 });
    expect(r.newBadges).not.toContain('all-games');
    expect(r.progress.gamesPlayed).toEqual(['rhyme-time']);
  });
  it('finishing all four units of Listening Land counts as a finished world', () => {
    let progress = emptyProgress('p');
    const badges: string[] = [];
    for (const [i, id] of ['w0-u01', 'w0-u02', 'w0-u03', 'w0-u04'].entries()) {
      const r = applyLessonResult(progress, { ...base, unitId: id, worldId: 0, games: ['sound-talk'] }, '2026-12-01', { 0: 4 });
      progress = r.progress;
      badges.push(...r.newBadges);
      expect(badges.includes('first-world'), `after unit ${i + 1}`).toBe(i === 3);
    }
  });
  it('progress saved before Listening Land (no listening games, no w0 results) still parses', () => {
    const old = { ...emptyProgress('p'), gamesPlayed: ['sound-pop'], unitResults: { 'w1-u01': { bestStars: 3, attempts: 1, masteredOn: null } } };
    expect(ProgressSchema.parse(old)).toEqual(old);
  });
});

import { describe, expect, it } from 'vitest';
import { mergeProfiles, mergeProgress } from './merge';
import { emptyProgress, ProgressSchema, type Profile, type ProfileProgress } from './schema';

const profile = (id: string, name: string): Profile => ({ id, name, owlColour: 'mint', level: 'basic', createdAt: '2026-11-30' });
const phone: ProfileProgress = {
  ...emptyProgress('p1'),
  unitResults: {
    'w1-u01': { bestStars: 3, attempts: 1, masteredOn: '2026-11-02', lastScore: { correct: 8, total: 8 } },
    'w1-u02': { bestStars: 1, attempts: 1, masteredOn: null },
  },
  srs: { 'g:s': { itemId: 'g:s', box: 3, dueOn: '2026-11-20' } },
  playDays: ['2026-11-02', '2026-11-04'], lessonsByDay: { '2026-11-02': 1 }, minutesByDay: { '2026-11-02': 6 },
  stickers: ['w1-u01', 'w1-u02'], wordsRead: 9, equipped: ['hat'], practise: { s: { count: 1, lastAt: 5 } },
};
const laptop: ProfileProgress = {
  ...emptyProgress('p1'),
  unitResults: {
    'w1-u01': { bestStars: 2, attempts: 3, masteredOn: '2026-11-03', lastScore: { correct: 6, total: 8 } },
    'w1-u03': { bestStars: 2, attempts: 1, masteredOn: '2026-11-05' },
  },
  srs: { 'g:s': { itemId: 'g:s', box: 1, dueOn: '2026-11-10' }, 'g:a': { itemId: 'g:a', box: 1, dueOn: '2026-11-06' } },
  playDays: ['2026-11-03', '2026-11-04'], lessonsByDay: { '2026-11-02': 2, '2026-11-03': 1 }, minutesByDay: { '2026-11-03': 4 },
  stickers: ['w1-u01', 'w1-u03'], wordsRead: 4, practise: { s: { count: 4, lastAt: 9 } },
};

describe('mergeProgress', () => {
  const merged = mergeProgress(phone, laptop);
  it('keeps the best of each lesson and every lesson from both devices', () => {
    expect(merged.unitResults['w1-u01']).toEqual({ bestStars: 3, attempts: 3, masteredOn: '2026-11-02', lastScore: { correct: 6, total: 8 } });
    expect(Object.keys(merged.unitResults).sort()).toEqual(['w1-u01', 'w1-u02', 'w1-u03']);
    expect(merged.stickers.sort()).toEqual(['w1-u01', 'w1-u02', 'w1-u03']);
  });
  it('keeps the more recent review, all play days in order, and the higher count for a day', () => {
    expect(merged.srs['g:s']?.box).toBe(3);
    expect(merged.srs['g:a']).toBeDefined();
    expect(merged.playDays).toEqual(['2026-11-02', '2026-11-03', '2026-11-04']);
    expect(merged.lessonsByDay).toEqual({ '2026-11-02': 2, '2026-11-03': 1 });
    expect(merged.practise).toEqual({ s: { count: 4, lastAt: 9 } });
    expect(merged.equipped).toEqual(['hat']);
  });
  it('is still valid progress, and combining the same file again changes nothing', () => {
    expect(ProgressSchema.safeParse(merged).success).toBe(true);
    expect(mergeProgress(merged, laptop)).toEqual(merged);
  });
  it('adds no empty optional lists', () => {
    expect(mergeProgress(emptyProgress('p1'), emptyProgress('p1'))).toEqual(emptyProgress('p1'));
  });
});

describe('mergeProfiles', () => {
  it('matches by id and never by name', () => {
    const joined = mergeProfiles([profile('a', 'Sam')], [profile('a', 'Samuel'), profile('b', 'Sam')]);
    expect(joined.map((p) => [p.id, p.name])).toEqual([['a', 'Sam'], ['b', 'Sam']]);
  });
});

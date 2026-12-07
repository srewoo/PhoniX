import { describe, expect, it } from 'vitest';
import { emptyProgress } from '@phonix/core';
import { minutesInLast, scoreText, spokenSummary, summarise } from './progressSummary';

const srs = (itemId: string, box: 1 | 2 | 3 | 4 | 5) => [itemId, { itemId, box, dueOn: '2026-12-01' }] as const;

describe('progressSummary', () => {
  it('handles empty progress', () => {
    const s = summarise(emptyProgress('p'), '2026-12-07');
    expect(s).toMatchObject({ worlds: [], unitsMastered: 0, soundsSecure: [], soundsToRevisit: [], spoken: null, minutes7: 0, minutes28: 0, firstDay: null });
  });
  it('reads old saves without lastScore or spoken', () => {
    const p = { ...emptyProgress('p'), unitResults: { 'w1-u01': { bestStars: 2 as const, attempts: 3, masteredOn: null } } };
    const s = summarise(p, '2026-12-07');
    expect(s.worlds[0]?.rows[0]).toMatchObject({ bestStars: 2, lastScore: null, attempts: 3, masteredOn: null });
    expect(s.spoken).toBeNull();
    expect(scoreText(null)).toBe('not recorded');
    expect(scoreText({ correct: 4, total: 5 })).toBe('4 of 5');
  });
  it('counts mastered units and splits sounds by box', () => {
    const p = {
      ...emptyProgress('p'),
      unitResults: { 'w1-u01': { bestStars: 3 as const, attempts: 1, masteredOn: '2026-12-01', lastScore: { correct: 5, total: 5 } } },
      srs: Object.fromEntries([srs('g:s', 3), srs('g:a', 5), srs('g:t', 1), srs('w:sat', 2), srs('h:the', 1), srs('w:cat', 4)]),
    };
    const s = summarise(p, '2026-12-07');
    expect(s.unitsMastered).toBe(1);
    expect([...s.soundsSecure].sort()).toEqual(['a', 's']);
    expect(s.soundsToRevisit).toEqual(['t']);
    expect([...s.wordsToRevisit].sort()).toEqual(['sat', 'the']);
  });
  it('sums minutes over 7 and 28 days', () => {
    const p = { ...emptyProgress('p'), minutesByDay: { '2026-12-07': 5, '2026-12-01': 10, '2026-11-20': 7, '2026-10-01': 99 }, playDays: ['2026-11-20', '2026-10-01'] };
    expect(minutesInLast(p, '2026-12-07', 7)).toBe(15);
    const s = summarise(p, '2026-12-07');
    expect(s.minutes28).toBe(22);
    expect(s.firstDay).toBe('2026-10-01');
  });
  it('summarises read-aloud and flags tricky words', () => {
    const p = { ...emptyProgress('p'), spoken: {
      cat: { tries: 3, heard: 3, lastAt: 1 }, ship: { tries: 4, heard: 1, lastAt: 1 }, thin: { tries: 2, heard: 0, lastAt: 1 }, dog: { tries: 1, heard: 0, lastAt: 1 },
    } };
    expect(spokenSummary(p)).toEqual({ tried: 4, heard: 2, tricky: ['ship', 'thin'] });
  });
});

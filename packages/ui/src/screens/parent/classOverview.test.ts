import { describe, expect, it } from 'vitest';
import { emptyProgress, type Profile } from '@phonix/core';
import { daysNotBackedUp } from './BackupReminder';
import { classCsv, classRow } from './classOverview';

const profile = (over: Partial<Profile> = {}): Profile => ({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01', ...over });

describe('classRow', () => {
  it('says where a child is, what to revisit and when they last played', () => {
    const progress = {
      ...emptyProgress('a'), unitResults: { 'w1-u01': { bestStars: 3 as const, attempts: 1, masteredOn: '2026-11-02' } },
      srs: { 'g:s': { itemId: 'g:s', box: 1 as const, dueOn: '2026-11-03' } }, playDays: ['2026-11-04', '2026-11-02'], minutesByDay: { '2026-11-04': 5 },
    };
    const row = classRow({ profile: profile({ assignedUnit: 'w2-u01' }), progress }, '2026-11-05');
    expect(row).toMatchObject({ name: 'Ava', mastered: 1, toRevisit: ['s'], minutes7: 5, lastPlayed: '2026-11-04' });
    expect(row.nextUnit).toBeTruthy();
    expect(row.assigned).toBeTruthy();
  });
  it('copes with an explorer who never played and a picked lesson that no longer exists', () => {
    const row = classRow({ profile: profile({ name: '', assignedUnit: 'w99-u01' }), progress: emptyProgress('a') }, '2026-11-05');
    expect(row).toMatchObject({ name: 'mint owl', assigned: null, lastPlayed: null, mastered: 0 });
  });
});

describe('classCsv', () => {
  const base = classRow({ profile: profile(), progress: emptyProgress('a') }, '2026-11-05');
  it('quotes commas and quotes', () => {
    expect(classCsv([{ ...base, name: 'Ava "A", B' }]).split('\r\n')[1]).toMatch(/^"Ava ""A"", B",basic,/);
  });
  it.each(['=1+1', '+1', '-1', '@x'])('a name like %s cannot run as a spreadsheet formula', (name) => {
    expect(classCsv([{ ...base, name }]).split('\r\n')[1]?.startsWith(`'${name},`)).toBe(true);
  });
});

describe('daysNotBackedUp', () => {
  it('counts each day once and only days after the last backup', () => {
    const days = [['2026-11-01', '2026-11-02'], ['2026-11-02', '2026-11-03']];
    expect(daysNotBackedUp(days, undefined)).toBe(3);
    expect(daysNotBackedUp(days, '2026-11-02')).toBe(1);
  });
});

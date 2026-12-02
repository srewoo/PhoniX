import { describe, expect, it } from 'vitest';
import { createDiagnostics, fixedClock, MemoryKv, ProgressRepo } from '@phonix/core';
import { findUnit, GRAPHEMES } from '@phonix/content';
import { FakeAudio } from '../audio/fakes';
import { completedFocus } from './completedFocus';
import { createAppStore } from './appStore';

async function ready(completed: readonly string[]) {
  const kv = new MemoryKv();
  const clock = fixedClock('2026-11-30', 60_000);
  const diagnostics = createDiagnostics(kv, clock);
  const repo = new ProgressRepo(kv, diagnostics);
  const audio = new FakeAudio();
  const store = createAppStore({ repo, diagnostics, audio, clock, persistent: true, newId: () => 'p1' });
  await store.getState().init();
  await store.getState().createProfile({ name: 'Ava', owlColour: 'mint', level: 'intermediate' });
  await repo.updateProgress('p1', (p) => ({
    ...p, unitResults: Object.fromEntries(completed.map((id) => [id, { bestStars: 2 as const, attempts: 1, masteredOn: null }])), stickers: [...completed],
  }));
  await store.getState().selectProfile('p1');
  return { store, audio };
}

describe('completedFocus', () => {
  const result = { bestStars: 2 as const, attempts: 1, masteredOn: null };
  const focus = (id: string) => findUnit(id)!.unit.focus;
  it('lists completed units most recently completed first (sticker order), not latest in the curriculum', () => {
    // The child finished w1-u05 first, then went back and finished w1-u01 and w1-u02.
    const progress = {
      unitResults: { 'w1-u01': result, 'w1-u02': result, 'w1-u05': result },
      stickers: ['w1-u05', 'w1-u01', 'w1-u02'],
    };
    expect(completedFocus(progress, 'w1-u09')).toEqual([focus('w1-u02'), focus('w1-u01'), focus('w1-u05')]);
    expect(completedFocus(progress, 'w1-u02')).toEqual([focus('w1-u01'), focus('w1-u05')]); // never the unit being played
  });
  it('replaying an old unit does not move it to the front, and nothing completed gives nothing', () => {
    const progress = { unitResults: { 'w1-u01': { ...result, attempts: 5 }, 'w1-u02': result }, stickers: ['w1-u01', 'w1-u02'] };
    expect(completedFocus(progress, 'w1-u03')).toEqual([focus('w1-u02'), focus('w1-u01')]);
    expect(completedFocus({ unitResults: {}, stickers: [] }, 'w1-u01')).toEqual([]);
  });
  it('a completed unit that has no sticker still counts, after the stickered ones, latest in the curriculum first', () => {
    const progress = { unitResults: { 'w1-u01': result, 'w1-u02': result, 'w1-u04': result }, stickers: ['w1-u02'] };
    expect(completedFocus(progress, 'w1-u09')).toEqual([focus('w1-u02'), focus('w1-u04'), focus('w1-u01')]);
  });
});

describe('speed sounds in a started lesson', () => {
  it('reviews only sounds from completed units (never this unit) and preloads every sound it will play', async () => {
    const { store, audio } = await ready(['w1-u01', 'w1-u02']);
    await store.getState().startLesson('w1-u03');
    const lesson = store.getState().lesson!;
    const now = findUnit('w1-u03')!.unit.focus;
    expect(lesson.step).toBe('speed');
    expect(lesson.speed).toEqual(expect.arrayContaining(findUnit('w1-u02')!.unit.focus));
    expect(lesson.speed).toEqual(expect.arrayContaining(findUnit('w1-u01')!.unit.focus));
    for (const id of now) expect(lesson.speed).not.toContain(id);
    expect(lesson.speed!.length).toBeLessThanOrEqual(8);
    expect(audio.preloaded).toEqual(expect.arrayContaining(['instruction.speed', 'instruction.speed-faster', 'instruction.label-skip', 'instruction.label-hear-it']));
    for (const id of lesson.speed!) expect(audio.preloaded).toContain(`phoneme.${GRAPHEMES.get(id)!.phoneme}`);
  });
  it('has no speed step in a first lesson: nothing has been taught yet', async () => {
    const { store } = await ready([]);
    await store.getState().startLesson('w1-u01');
    expect(store.getState().lesson?.speed).toEqual([]);
    expect(store.getState().lesson?.step).toBe('meet');
  });
  it('is left out in a morpheme unit (World 7) even with many completed units, and goes straight to the next step', async () => {
    const { store } = await ready(['w1-u01', 'w1-u02', 'w1-u03', 'w7-u01']);
    await store.getState().startLesson('w7-u02');
    expect(store.getState().lesson?.speed).toEqual([]);
    expect(store.getState().lesson?.step).not.toBe('speed');
  });
  it('is left out when fewer than 3 sounds are taught (only w1-u02 done: i and n)', async () => {
    const { store } = await ready(['w1-u02']);
    await store.getState().startLesson('w1-u03');
    expect(store.getState().lesson?.speed).toEqual([]);
    expect(store.getState().lesson?.step).toBe('meet');
  });
  it('is left out for a check-only redo', async () => {
    const { store } = await ready(['w1-u01', 'w1-u02']);
    await store.getState().redoCheck('w1-u03');
    expect(store.getState().lesson).toMatchObject({ checkOnly: true, step: 'check' });
    expect(store.getState().lesson?.speed ?? []).toEqual([]);
  });
  it('resumes a saved lesson with its own sounds and step', async () => {
    const { store } = await ready(['w1-u01']);
    await store.getState().startLesson('w1-u03');
    const speed = store.getState().lesson!.speed;
    await store.getState().advance();
    store.getState().leaveLesson();
    await store.getState().startLesson('w1-u03');
    expect(store.getState().lesson).toMatchObject({ step: 'meet', speed });
  });
});

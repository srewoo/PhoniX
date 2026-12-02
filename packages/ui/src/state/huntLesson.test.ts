import { describe, expect, it } from 'vitest';
import { createDiagnostics, fixedClock, MemoryKv, ProgressRepo, type LessonState } from '@phonix/core';
import { FakeAudio } from '../audio/fakes';
import { createAppStore } from './appStore';
import { lessonAudioKeys } from './lessonAudio';
import { findUnit } from '@phonix/content';

async function ready() {
  const kv = new MemoryKv();
  const clock = fixedClock('2026-11-30', 60_000);
  const diagnostics = createDiagnostics(kv, clock);
  const repo = new ProgressRepo(kv, diagnostics);
  const audio = new FakeAudio();
  const store = createAppStore({ repo, diagnostics, audio, clock, persistent: true, newId: () => 'p1' });
  await store.getState().init();
  await store.getState().createProfile({ name: 'Ava', owlColour: 'mint', level: 'basic' });
  await store.getState().selectProfile('p1');
  return { store, audio };
}

describe('sound hunt in a started lesson', () => {
  it('is built for a consonant unit with pictured words and sits between meet and the first game', async () => {
    const { store } = await ready();
    await store.getState().startLesson('w3-u01');
    const lesson = store.getState().lesson as LessonState;
    expect(lesson.hunt!.length).toBeGreaterThanOrEqual(4);
    expect(lesson.hunt!.every((r) => r.sound === 'sh')).toBe(true);
    for (let i = 0; i < 6 && store.getState().lesson?.step !== 'meet'; i++) await store.getState().advance();
    await store.getState().advance();
    expect(store.getState().lesson?.step).toBe('hunt');
    await store.getState().advance();
    expect(store.getState().lesson?.step).toBe('game1');
  });

  it('is skipped for a vowel unit: meet goes straight to the first game', async () => {
    const { store } = await ready();
    await store.getState().startLesson('w2-u01');
    expect(store.getState().lesson?.hunt).toEqual([]);
    for (let i = 0; i < 6 && store.getState().lesson?.step !== 'meet'; i++) await store.getState().advance();
    await store.getState().advance();
    expect(store.getState().lesson?.step).toBe('game1');
  });

  it('is skipped for a check-only redo', async () => {
    const { store } = await ready();
    await store.getState().redoCheck('w3-u01');
    expect(store.getState().lesson).toMatchObject({ checkOnly: true, step: 'check' });
    expect(store.getState().lesson?.hunt ?? []).toEqual([]);
  });

  it('preloads every word, sound and line the hunt can say', async () => {
    const { store, audio } = await ready();
    await store.getState().startLesson('w3-u01');
    const lesson = store.getState().lesson as LessonState;
    for (const r of lesson.hunt!) {
      expect(audio.preloaded).toContain(`word.${r.word}`);
      expect(audio.preloaded).toContain('phoneme.sh');
    }
    expect(audio.preloaded).toEqual(expect.arrayContaining(['instruction.hunt', 'instruction.hunt-listen', 'instruction.hunt-does', 'instruction.hunt-starts', 'instruction.label-yes', 'instruction.label-no']));
    // the sound each missed word starts with
    const keys = lessonAudioKeys(findUnit('w3-u01')!.unit, { ...lesson, hunt: [{ itemId: 'x', word: 'pig', picture: '🐷', sound: 'sh', first: 'p', yes: false }] });
    expect(keys).toEqual(expect.arrayContaining(['phoneme.p', 'word.pig']));
  });

  it('a lesson saved without a hunt resumes and goes on past it', async () => {
    const { store } = await ready();
    await store.getState().startLesson('w3-u01');
    const lesson = store.getState().lesson as LessonState;
    const { hunt: _h, ...old } = lesson;
    store.setState({ lesson: { ...old, step: 'meet' } as LessonState });
    await store.getState().advance();
    expect(store.getState().lesson?.step).toBe('game1');
  });
});

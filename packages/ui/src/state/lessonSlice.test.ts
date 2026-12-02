import { describe, expect, it } from 'vitest';
import { createDiagnostics, fixedClock, MemoryKv, ProgressRepo } from '@phonix/core';
import { FakeAudio } from '../audio/fakes';
import { createAppStore } from './appStore';

async function ready() {
  const kv = new MemoryKv();
  const clock = fixedClock('2026-11-30', 60_000);
  const diagnostics = createDiagnostics(kv, clock);
  const repo = new ProgressRepo(kv, diagnostics);
  const audio = new FakeAudio();
  const store = createAppStore({ repo, diagnostics, audio, clock, persistent: true, newId: () => 'p1' });
  await store.getState().init();
  await store.getState().createProfile({ name: 'Ava', owlColour: 'mint', level: 'basic' });
  return { store, repo, audio };
}

describe('lesson slice', () => {
  it('preloads audio, then opens a first lesson at the meet card (no speed sounds: nothing taught yet)', async () => {
    const { store, audio } = await ready();
    await store.getState().startLesson('w1-u01');
    expect(audio.preloaded).toContain('phoneme.s');
    expect(audio.preloaded).not.toContain('instruction.speed');
    expect(store.getState().screen.name).toBe('lesson');
    expect(store.getState().lesson?.step).toBe('meet');
  });
  it('preloads every meaning phrase clip and the meaning instruction for a prefix unit (polish C3)', async () => {
    const { store, audio } = await ready();
    await store.getState().startLesson('w7-u02');
    const lesson = store.getState().lesson!;
    const keys = [...lesson.meaning, ...lesson.check].flatMap((r) => Object.values(r.phrases ?? {}).flatMap((p) => p.keys));
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.filter((k) => !audio.preloaded.includes(k))).toEqual([]);
    expect(audio.preloaded).toContain('instruction.meaning');
    expect(audio.preloaded).toContain('instruction.label-check');
  });
  it('saves the in-flight lesson so it can resume', async () => {
    const { store, repo } = await ready();
    await store.getState().startLesson('w1-u01');
    store.getState().answer('g:s', true);
    await new Promise((r) => setTimeout(r, 0));
    expect(await repo.inflight('p1')).toMatchObject({ unitId: 'w1-u01' });
  });
  it('resumes the same unit instead of starting over', async () => {
    const { store } = await ready();
    await store.getState().startLesson('w1-u01');
    await store.getState().advance(); // meet -> the sound hunt (w1-u01 has one)
    store.getState().leaveLesson();
    await store.getState().startLesson('w1-u01');
    expect(store.getState().lesson?.step).toBe('hunt');
  });
  it('applies the result and shows the reward when the check finishes', async () => {
    const { store, repo, audio } = await ready();
    await store.getState().startLesson('w1-u01');
    while (store.getState().lesson?.step !== 'check') await store.getState().advance();
    for (const r of store.getState().lesson!.check) store.getState().answer(r.itemId, true);
    await store.getState().advance();
    expect(store.getState().screen.name).toBe('reward');
    expect(store.getState().lastResult?.stars).toBe(3);
    expect((await repo.progress('p1')).stickers).toEqual(['w1-u01']);
    expect(await repo.inflight('p1')).toBeUndefined();
    expect(audio.sfxPlayed).toContain('done');
  });
  it('ignores a synchronous second advance', async () => {
    const { store } = await ready();
    await store.getState().startLesson('w1-u01');
    await Promise.all([store.getState().advance(), store.getState().advance()]);
    expect(store.getState().lesson?.step).toBe('hunt'); // one step on (meet -> hunt), not two
  });
  it('applies the result once when advance is called twice at the end of check', async () => {
    const { store, repo, audio } = await ready();
    await store.getState().startLesson('w1-u01');
    while (store.getState().lesson?.step !== 'check') await store.getState().advance();
    for (const r of store.getState().lesson!.check) store.getState().answer(r.itemId, true);
    await Promise.all([store.getState().advance(), store.getState().advance()]);
    expect((await repo.progress('p1')).stickers).toEqual(['w1-u01']);
    expect(audio.sfxPlayed.filter((n) => n === 'done')).toHaveLength(1);
  });
});

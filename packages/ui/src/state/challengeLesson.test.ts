import { describe, expect, it } from 'vitest';
import { createDiagnostics, fixedClock, MemoryKv, ProgressRepo } from '@phonix/core';
import { FakeAudio } from '../audio/fakes';
import { createAppStore } from './appStore';

async function ready() {
  const kv = new MemoryKv();
  const clock = fixedClock('2026-11-30', 60_000);
  const diagnostics = createDiagnostics(kv, clock);
  const store = createAppStore({ repo: new ProgressRepo(kv, diagnostics), diagnostics, audio: new FakeAudio(), clock, persistent: true, newId: () => 'p1' });
  await store.getState().init();
  await store.getState().createProfile({ name: 'Ava', owlColour: 'mint', level: 'basic' });
  return store;
}

async function finish(store: Awaited<ReturnType<typeof ready>>) {
  while (store.getState().lesson?.step !== 'check') await store.getState().advance();
  for (const r of store.getState().lesson!.check) store.getState().answer(r.itemId, true);
  await store.getState().advance();
}

describe('challenge word on the result', () => {
  it('a full lesson stores a word, a check-only redo does not', async () => {
    const store = await ready();
    await store.getState().startLesson('w1-u01');
    await finish(store);
    const word = store.getState().lastResult?.challenge;
    expect(word).toBeTruthy();
    await store.getState().redoCheck('w1-u01');
    for (const r of store.getState().lesson!.check) store.getState().answer(r.itemId, true);
    await store.getState().advance();
    expect(store.getState().lastResult?.challenge).toBeUndefined();
  });
});

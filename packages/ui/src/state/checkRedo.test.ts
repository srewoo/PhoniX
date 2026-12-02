import { describe, expect, it } from 'vitest';
import { createDiagnostics, fixedClock, MemoryKv, ProgressRepo } from '@phonix/core';
import { FakeAudio } from '../audio/fakes';
import { createAppStore } from './appStore';
import { CHECK_INSTRUCTION_KEYS } from './checkInstruction';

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

type Store = Awaited<ReturnType<typeof ready>>['store'];

/** Answers every check round (first try) and finishes. */
async function finishCheck(store: Store, correct: boolean): Promise<void> {
  for (const r of store.getState().lesson!.check) store.getState().answer(r.itemId, correct);
  await store.getState().advance();
}

async function toCheck(store: Store): Promise<void> {
  await store.getState().startLesson('w1-u01');
  while (store.getState().lesson?.step !== 'check') await store.getState().advance();
}

describe('restarting the check', () => {
  it('starts again from question 1: only the new run is scored, and it preloads the check instructions', async () => {
    const { store, audio } = await ready();
    await toCheck(store);
    expect(CHECK_INSTRUCTION_KEYS.filter((k) => !audio.preloaded.includes(k))).toEqual([]);
    for (const r of store.getState().lesson!.check) store.getState().answer(r.itemId, false);
    const answered = store.getState().lesson!.log.length;
    expect(answered).toBeGreaterThan(0);
    await store.getState().restartCheck();
    expect(store.getState().lesson).toMatchObject({ step: 'check', checkRun: 1, checkFrom: answered });
    await finishCheck(store, true);
    expect(store.getState().lastResult?.stars).toBe(3);
  });
  it('does nothing outside the check', async () => {
    const { store } = await ready();
    await store.getState().startLesson('w1-u01');
    const before = store.getState().lesson;
    await store.getState().restartCheck();
    expect(store.getState().lesson).toBe(before);
  });
});

describe('doing the check again after a lesson', () => {
  it('reruns just the check, keeps the best stars, reviews the answers, and is not another lesson today', async () => {
    const { store, repo } = await ready();
    await toCheck(store);
    await finishCheck(store, true);
    const first = await repo.progress('p1');
    expect(first.unitResults['w1-u01']?.bestStars).toBe(3);

    await store.getState().redoCheck('w1-u01');
    expect(store.getState().screen.name).toBe('lesson');
    expect(store.getState().lesson).toMatchObject({ unitId: 'w1-u01', step: 'check', checkOnly: true, warmup: [], log: [] });
    await finishCheck(store, false);

    expect(store.getState().screen.name).toBe('reward');
    expect(store.getState().lastResult?.stars).toBe(1);
    const after = await repo.progress('p1');
    expect(after.unitResults['w1-u01']).toMatchObject({ bestStars: 3, attempts: 2 });
    expect(after.lessonsByDay['2026-11-30']).toBe(first.lessonsByDay['2026-11-30']);
    expect(after.srs).not.toEqual(first.srs); // the missed answers reach spaced repetition
  });
  it('a redo left half way is not resumed when the unit is played from the map', async () => {
    const { store } = await ready();
    await store.getState().redoCheck('w1-u01');
    store.getState().answer(store.getState().lesson!.check[0]!.itemId, true);
    await new Promise((r) => setTimeout(r, 0));
    store.getState().leaveLesson();
    await store.getState().startLesson('w1-u01');
    expect(store.getState().lesson?.checkOnly).toBeUndefined();
    expect(store.getState().lesson?.step).toBe('meet'); // a whole lesson, from its first step
  });
});

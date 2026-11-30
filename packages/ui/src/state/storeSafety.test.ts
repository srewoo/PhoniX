import { describe, expect, it } from 'vitest';
import {
  createDiagnostics, fixedClock, MemoryKv, ProgressRepo, ResilientKv, type Clock, type KeyValue,
} from '@phonix/core';
import { FakeAudio } from '../audio/fakes';
import { createAppStore } from './appStore';
import type { AppDeps } from './deps';

function storeOn(kv: KeyValue, clock: Clock = fixedClock('2026-11-30', 60_000)) {
  const diagnostics = createDiagnostics(kv, clock);
  const repo = new ProgressRepo(kv, diagnostics);
  const audio = new FakeAudio();
  const deps: AppDeps = { repo, diagnostics, audio, clock, persistent: true, newId: () => 'p1' };
  return { store: createAppStore(deps), repo, diagnostics, audio };
}

type Store = ReturnType<typeof storeOn>['store'];

async function finishUnit(store: Store, unitId: string) {
  await store.getState().startLesson(unitId);
  while (store.getState().lesson?.step !== 'check') await store.getState().advance();
  for (const r of store.getState().lesson!.check) store.getState().answer(r.itemId, true);
  await store.getState().advance();
}

async function profileReady(store: Store) {
  await store.getState().init();
  if (store.getState().profiles.length === 0) await store.getState().createProfile({ name: 'Mia', owlColour: 'mint', level: 'basic' });
  else await store.getState().selectProfile('p1');
}

describe('progress writes across tabs (I1)', () => {
  it('two store instances sharing one KV keep both finished lessons', async () => {
    const kv = new MemoryKv();
    const tabA = storeOn(kv);
    const tabB = storeOn(kv);
    await profileReady(tabA.store);
    await profileReady(tabB.store);
    await finishUnit(tabA.store, 'w1-u01');
    await finishUnit(tabB.store, 'w1-u02');
    const saved = await tabA.repo.progress('p1');
    expect(saved.stickers).toEqual(['w1-u01', 'w1-u02']);
    expect(Object.keys(saved.unitResults).sort()).toEqual(['w1-u01', 'w1-u02']);
  });
  it('equip from a stale tab keeps a sticker saved by the other tab', async () => {
    const kv = new MemoryKv();
    const tabA = storeOn(kv);
    const tabB = storeOn(kv);
    await profileReady(tabA.store);
    await profileReady(tabB.store);
    await finishUnit(tabA.store, 'w1-u01');
    await tabB.store.getState().equip([]);
    expect((await tabB.repo.progress('p1')).stickers).toEqual(['w1-u01']);
    expect(tabB.store.getState().progress?.stickers).toEqual(['w1-u01']);
  });
});

describe('storage failure mid-session (I5)', () => {
  it('still shows the reward and switches to in-memory mode with a diagnostic', async () => {
    const disk = new MemoryKv();
    let broken = false;
    const flaky: KeyValue = {
      get: (k) => disk.get(k),
      set: async (k, v) => { if (broken) throw new Error('QuotaExceededError'); await disk.set(k, v); },
      del: (k) => disk.del(k),
      clear: () => disk.clear(),
      keys: (p) => disk.keys(p),
    };
    let store: Store | undefined;
    const kv = new ResilientKv(flaky, (e) => { void store?.getState().storageLost(e); });
    const ctx = storeOn(kv);
    store = ctx.store;
    await profileReady(store);
    broken = true;
    await finishUnit(store, 'w1-u01');
    expect(store.getState().screen.name).toBe('reward');
    expect(store.getState().lastResult?.stars).toBe(3);
    expect(store.getState().persistent).toBe(false);
    expect((await ctx.diagnostics.list()).map((d) => d.kind)).toContain('storage-failed');
    expect((await ctx.repo.progress('p1')).stickers).toEqual(['w1-u01']);
  });
  it('shows the reward even if the result save itself rejects', async () => {
    const ctx = storeOn(new MemoryKv());
    await profileReady(ctx.store);
    ctx.repo.updateProgress = async () => { throw new Error('disk gone'); };
    await finishUnit(ctx.store, 'w1-u01');
    expect(ctx.store.getState().screen.name).toBe('reward');
    expect(ctx.store.getState().progress?.stickers).toEqual(['w1-u01']);
    expect((await ctx.diagnostics.list()).map((d) => d.kind)).toContain('save-progress-failed');
  });
  it('the storage notice can be dismissed for the rest of the session', async () => {
    const ctx = storeOn(new MemoryKv());
    await ctx.store.getState().storageLost(new Error('x'));
    expect(ctx.store.getState().storageNoticeDismissed).toBe(false);
    ctx.store.getState().dismissStorageNotice();
    await ctx.store.getState().storageLost(new Error('again'));
    expect(ctx.store.getState().storageNoticeDismissed).toBe(true);
  });
});

describe('lesson edges (minors)', () => {
  it('Android back while a lesson is loading returns to the map instead of exiting (M1)', async () => {
    const ctx = storeOn(new MemoryKv());
    await profileReady(ctx.store);
    let release: () => void = () => undefined;
    let preloading: () => void = () => undefined;
    const reached = new Promise<void>((r) => { preloading = r; });
    ctx.audio.preload = () => new Promise<void>((r) => { release = r; preloading(); });
    const starting = ctx.store.getState().startLesson('w1-u01');
    await reached;
    expect(ctx.store.getState().screen.name).toBe('lesson-loading');
    expect(ctx.store.getState().back()).toBe('handled');
    expect(ctx.store.getState().screen.name).toBe('map');
    release();
    await starting;
    expect(ctx.store.getState().screen.name).toBe('map');
    expect(ctx.store.getState().lesson).toBeNull();
  });
  it('a lesson resumed hours later records at most 30 minutes (M3)', async () => {
    let now = 60_000;
    const clock: Clock = { today: () => '2026-11-30', now: () => now };
    const ctx = storeOn(new MemoryKv(), clock);
    await profileReady(ctx.store);
    await ctx.store.getState().startLesson('w1-u01');
    ctx.store.getState().leaveLesson();
    await new Promise((r) => setTimeout(r, 0));
    now += 10 * 60 * 60 * 1000;
    await finishUnit(ctx.store, 'w1-u01');
    expect((await ctx.repo.progress('p1')).minutesByDay['2026-11-30']).toBeLessThanOrEqual(30);
  });
});

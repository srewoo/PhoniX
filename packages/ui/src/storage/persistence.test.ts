import { describe, expect, it, vi } from 'vitest';
import { fixedClock, MemoryKv, type KeyValue } from '@phonix/core';
import { createKv } from './dexieKv';
import { openPersistence } from './persistence';

const clock = fixedClock('2026-11-30', 5);

describe('createKv', () => {
  it('returns the open error instead of discarding it', async () => {
    const boom = new Error('VersionError');
    const result = await createKv(async () => { throw boom; });
    expect(result.persistent).toBe(false);
    expect(result.error).toBe(boom);
  });
});

describe('openPersistence', () => {
  it('logs an open failure to diagnostics and runs in memory', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const p = await openPersistence(clock, async () => { throw new Error('blocked'); });
    expect(p.persistent).toBe(false);
    expect((await p.diagnostics.list()).map((d) => `${d.kind}:${d.detail}`)).toEqual(['storage-open-failed:blocked']);
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });
  it('tells the listener once when a write fails later, and keeps the data in memory', async () => {
    const disk = new MemoryKv();
    let broken = false;
    const flaky: KeyValue = {
      get: (k) => disk.get(k), del: (k) => disk.del(k), clear: () => disk.clear(), keys: (p) => disk.keys(p),
      set: async (k, v) => { if (broken) throw new Error('QuotaExceededError'); await disk.set(k, v); },
    };
    const p = await openPersistence(clock, async () => flaky);
    const lost = vi.fn();
    p.onLost(lost);
    expect(p.persistent).toBe(true);
    broken = true;
    await p.repo.saveHousehold({ accent: 'uk', dailyGoal: 1, sessionMinutes: null, musicVolume: 0, sfxVolume: 0 });
    await p.repo.saveHousehold({ accent: 'us', dailyGoal: 2, sessionMinutes: null, musicVolume: 0, sfxVolume: 0 });
    expect(lost).toHaveBeenCalledOnce();
    expect((await p.repo.household()).dailyGoal).toBe(2);
  });
});

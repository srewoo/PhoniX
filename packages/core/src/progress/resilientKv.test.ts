import { describe, expect, it, vi } from 'vitest';
import { MemoryKv } from './memoryKv';
import { ResilientKv } from './resilientKv';

function flaky() {
  const inner = new MemoryKv();
  let failWrites = false;
  const kv = {
    get: (k: string) => inner.get(k),
    keys: (prefix: string) => inner.keys(prefix),
    set: async (k: string, v: unknown) => { if (failWrites) throw new Error('QuotaExceededError'); await inner.set(k, v); },
    del: async (k: string) => { if (failWrites) throw new Error('QuotaExceededError'); await inner.del(k); },
    clear: async () => { if (failWrites) throw new Error('QuotaExceededError'); await inner.clear(); },
  };
  return { kv, inner, breakWrites: () => { failWrites = true; } };
}

describe('ResilientKv', () => {
  it('passes through while storage works', async () => {
    const { kv, inner } = flaky();
    const onFallback = vi.fn();
    const r = new ResilientKv(kv, onFallback);
    await r.set('a', 1);
    expect(await inner.get('a')).toBe(1);
    expect(r.persistent).toBe(true);
    expect(onFallback).not.toHaveBeenCalled();
  });
  it('switches to memory on the first write failure, reports once, and keeps working', async () => {
    const { kv, inner, breakWrites } = flaky();
    const onFallback = vi.fn();
    const r = new ResilientKv(kv, onFallback);
    await r.set('kept', 'disk');
    breakWrites();
    await expect(r.set('a', { n: 1 })).resolves.toBeUndefined();
    await r.set('b', 2);
    expect(onFallback).toHaveBeenCalledOnce();
    expect(onFallback.mock.calls[0]?.[0]).toBeInstanceOf(Error);
    expect(r.persistent).toBe(false);
    expect(await r.get('a')).toEqual({ n: 1 });
    expect(await r.get('kept')).toBe('disk');
    expect(await inner.get('a')).toBeUndefined();
  });
  it('honours deletes and clear in memory mode without touching disk', async () => {
    const { kv, inner, breakWrites } = flaky();
    const r = new ResilientKv(kv, () => undefined);
    await r.set('x', 1);
    await r.set('y', 2);
    breakWrites();
    await r.del('x');
    expect(await r.get('x')).toBeUndefined();
    expect(await inner.get('x')).toBe(1);
    await r.clear();
    expect(await r.get('y')).toBeUndefined();
    await r.set('z', 3);
    expect(await r.get('z')).toBe(3);
  });
  it('still falls back when the fallback listener throws', async () => {
    const { kv, breakWrites } = flaky();
    const r = new ResilientKv(kv, () => { throw new Error('listener'); });
    breakWrites();
    await expect(r.set('a', 1)).resolves.toBeUndefined();
    expect(await r.get('a')).toBe(1);
  });
});

describe('ResilientKv.keys', () => {
  it('merges device keys with the memory overlay and hides deleted ones', async () => {
    const { kv, breakWrites } = flaky();
    const r = new ResilientKv(kv, () => undefined);
    await r.set('q:a', 1);
    await r.set('q:b', 2);
    await r.set('other', 3);
    breakWrites();
    await r.del('q:a');
    await r.set('q:c', 4);
    expect((await r.keys('q:')).sort()).toEqual(['q:b', 'q:c']);
  });
});

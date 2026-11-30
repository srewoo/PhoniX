import { describe, expect, it } from 'vitest';
import { createKv } from './dexieKv';

describe('createKv', () => {
  it('persists through IndexedDB when available', async () => {
    const { kv, persistent } = await createKv();
    expect(persistent).toBe(true);
    await kv.set('a', { n: 1 });
    expect(await kv.get('a')).toEqual({ n: 1 });
    await kv.set('q:1', 1);
    await kv.set('r:1', 1);
    expect(await kv.keys('q:')).toEqual(['q:1']);
    await kv.clear();
    expect(await kv.get('a')).toBeUndefined();
  });
});

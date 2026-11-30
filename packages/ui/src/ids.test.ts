import { describe, expect, it } from 'vitest';
import { newId } from './ids';

describe('newId', () => {
  it('uses randomUUID when available', () => {
    expect(newId({ randomUUID: () => 'abc' as `${string}-${string}-${string}-${string}-${string}` })).toBe('abc');
  });
  it('falls back to a v4 uuid from getRandomValues', () => {
    const c = { getRandomValues: <T extends ArrayBufferView | null>(a: T) => { (a as unknown as Uint8Array).fill(255); return a; } };
    expect(newId(c as unknown as Crypto)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it('falls back to unique time+counter ids with no crypto', () => {
    const a = newId(null, () => 1000);
    const b = newId(null, () => 1000);
    expect(a).not.toBe(b);
    expect(a).toMatch(/^id-/);
  });
});

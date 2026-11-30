import { describe, expect, it } from 'vitest';
import { fixedClock } from '../util/clock';
import { createDiagnostics, MAX_DIAGNOSTICS } from './diagnostics';
import { MemoryKv } from './memoryKv';

describe('diagnostics', () => {
  it('keeps only the newest entries, newest first', async () => {
    const d = createDiagnostics(new MemoryKv(), fixedClock('2026-11-30', 5));
    for (let i = 0; i < MAX_DIAGNOSTICS + 5; i++) await d.record('audio-missing', `clip ${i}`);
    const list = await d.list();
    expect(list).toHaveLength(MAX_DIAGNOSTICS);
    expect(list[0]?.detail).toBe(`clip ${MAX_DIAGNOSTICS + 4}`);
  });
});

describe('diagnostics resilience', () => {
  it('record never rejects the caller when storage throws', async () => {
    const broken = new MemoryKv();
    broken.set = async () => { throw new Error('QuotaExceededError'); };
    const errors: unknown[] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => { errors.push(args); };
    try {
      const d = createDiagnostics(broken, fixedClock('2026-11-30', 5));
      await expect(d.record('audio-missing', 'x')).resolves.toBeUndefined();
      expect(errors).toHaveLength(1);
    } finally {
      console.error = original;
    }
  });
  it('keeps the valid entries when one stored entry is malformed', async () => {
    const kv = new MemoryKv();
    await kv.set('diagnostics', [{ at: 1, kind: 'a', detail: 'ok' }, { broken: true }]);
    const d = createDiagnostics(kv, fixedClock('2026-11-30', 5));
    expect((await d.list()).map((e) => e.kind)).toEqual(['a']);
  });
});

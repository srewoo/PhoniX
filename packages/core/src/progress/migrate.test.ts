import { describe, expect, it, vi } from 'vitest';
import { CURRENT_SCHEMA_VERSION, migrateRecord, PROGRESS_MIGRATIONS } from './migrate';
import { emptyProgress } from './schema';

describe('progress migrations', () => {
  it('has an identity step for v1 and the current version is covered', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(1);
    const p = emptyProgress('p1');
    expect(PROGRESS_MIGRATIONS[1]?.(p)).toEqual(p);
    for (let v = 1; v <= CURRENT_SCHEMA_VERSION; v++) expect(PROGRESS_MIGRATIONS[v]).toBeTypeOf('function');
  });
  it('runs every step from the stored version up to the current one', () => {
    const step = vi.fn((r: Record<string, unknown>) => ({ ...r, touched: true }));
    expect(migrateRecord({ schemaVersion: 1 }, { 1: step }, 1)).toEqual({ schemaVersion: 1, touched: true });
    expect(step).toHaveBeenCalledOnce();
  });
  it('leaves newer or non-object records untouched', () => {
    const step = vi.fn((r: Record<string, unknown>) => r);
    const newer = { schemaVersion: 9, a: 1 };
    expect(migrateRecord(newer, { 1: step }, 1)).toBe(newer);
    expect(migrateRecord('junk', { 1: step }, 1)).toBe('junk');
    expect(step).not.toHaveBeenCalled();
  });
});

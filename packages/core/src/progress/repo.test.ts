import { describe, expect, it } from 'vitest';
import { fixedClock } from '../util/clock';
import { createDiagnostics } from './diagnostics';
import { MemoryKv } from './memoryKv';
import { ProgressRepo } from './repo';
import { emptyProgress } from './schema';

const make = () => {
  const kv = new MemoryKv();
  const diagnostics = createDiagnostics(kv, fixedClock('2026-11-30', 1));
  return { kv, repo: new ProgressRepo(kv, diagnostics, { now: () => 7 }), diagnostics };
};

describe('ProgressRepo', () => {
  it('returns defaults on first launch', async () => {
    const { repo } = make();
    expect((await repo.household()).accent).toBe('us');
    expect(await repo.profiles()).toEqual([]);
  });
  it('round-trips a profile and its progress', async () => {
    const { repo } = make();
    await repo.saveProfile({ id: 'p1', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-30' });
    await repo.saveProgress({ ...emptyProgress('p1'), stickers: ['w1-u01'] });
    expect((await repo.profiles())[0]?.name).toBe('Ava');
    expect((await repo.progress('p1')).stickers).toEqual(['w1-u01']);
  });
  it('restores the backup when the current progress is corrupt', async () => {
    const { repo, kv, diagnostics } = make();
    await repo.saveProgress({ ...emptyProgress('p1'), stickers: ['w1-u01'] });
    await repo.saveProgress({ ...emptyProgress('p1'), stickers: ['w1-u01', 'w1-u02'] });
    await kv.set('progress:p1', { garbage: true });
    expect((await repo.progress('p1')).stickers).toEqual(['w1-u01']);
    expect((await diagnostics.list())[0]?.kind).toBe('progress-restored');
  });
  it('refuses to save invalid progress', async () => {
    const { repo } = make();
    await expect(repo.saveProgress({ ...emptyProgress('p1'), playDays: ['not-a-day'] })).rejects.toThrow();
  });
  it('deleting a profile removes its progress, backup and inflight state', async () => {
    const { repo, kv } = make();
    await repo.saveProfile({ id: 'p1', name: '', owlColour: 'peach', level: 'basic', createdAt: '2026-11-30' });
    await repo.saveProgress(emptyProgress('p1'));
    await repo.saveProgress({ ...emptyProgress('p1'), stickers: ['w1-u01'] });
    await repo.saveInflight('p1', { unitId: 'w1-u01' });
    expect(await kv.get('progress:p1:backup')).toBeDefined();
    await repo.deleteProfile('p1');
    expect(await kv.get('progress:p1')).toBeUndefined();
    expect(await kv.get('progress:p1:backup')).toBeUndefined();
    expect(await kv.get('inflight:p1')).toBeUndefined();
    expect(await repo.profiles()).toEqual([]);
  });
  it('writes the restored backup back so the corrupt read is logged only once', async () => {
    const { repo, kv, diagnostics } = make();
    await repo.saveProgress({ ...emptyProgress('p1'), stickers: ['w1-u01'] });
    await repo.saveProgress({ ...emptyProgress('p1'), stickers: ['w1-u01', 'w1-u02'] });
    await kv.set('progress:p1', { garbage: true });
    await repo.progress('p1');
    await repo.progress('p1');
    expect((await diagnostics.list()).filter((d) => d.kind === 'progress-restored')).toHaveLength(1);
    expect((await repo.progress('p1')).stickers).toEqual(['w1-u01']);
  });
  it('resets to empty and logs progress-reset when current and backup are both corrupt', async () => {
    const { repo, kv, diagnostics } = make();
    await kv.set('progress:p1', { garbage: true });
    await kv.set('progress:p1:backup', { garbage: true });
    expect(await repo.progress('p1')).toEqual(emptyProgress('p1'));
    expect(await kv.get('progress:p1')).toBeUndefined();
    expect(await kv.get('quarantine:progress:p1:7')).toEqual({ garbage: true });
    expect((await diagnostics.list()).map((d) => d.kind)).toContain('progress-reset');
  });
  it('still returns the backup when the diagnostics store throws', async () => {
    const kv = new MemoryKv();
    const failing = {
      record: async (): Promise<void> => { throw new Error('storage full'); },
      list: async () => [],
      clear: async (): Promise<void> => undefined,
    };
    const repo = new ProgressRepo(kv, failing);
    await repo.saveProgress({ ...emptyProgress('p1'), stickers: ['w1-u01'] });
    await repo.saveProgress({ ...emptyProgress('p1'), stickers: ['w1-u01', 'w1-u02'] });
    await kv.set('progress:p1', { garbage: true });
    expect((await repo.progress('p1')).stickers).toEqual(['w1-u01']);
  });
});

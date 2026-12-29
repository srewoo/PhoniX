import { describe, expect, it } from 'vitest';
import { fixedClock } from '../util/clock';
import { BACKUP_MAX_BYTES, BACKUP_MAX_PROFILES } from './backup';
import { createDiagnostics } from './diagnostics';
import { MemoryKv } from './memoryKv';
import { ProgressRepo } from './repo';
import { emptyProgress, type Profile } from './schema';

const make = () => {
  const kv = new MemoryKv();
  return { kv, repo: new ProgressRepo(kv, createDiagnostics(kv, fixedClock('2026-11-30', 1)), { now: () => 1_700_000_000_000 }) };
};
const profile = (id: string, name = 'Ava'): Profile => ({ id, name, owlColour: 'mint', level: 'basic', createdAt: '2026-11-30' });

async function seeded() {
  const ctx = make();
  await ctx.repo.saveHousehold({ accent: 'uk', dailyGoal: 2, sessionMinutes: 15, musicVolume: 0.1, sfxVolume: 0.2 });
  await ctx.repo.saveProfile(profile('p1'));
  await ctx.repo.saveProgress({ ...emptyProgress('p1'), stickers: ['w1-u01'], wordsRead: 4 });
  await ctx.repo.saveInflight('p1', { unitId: 'w1-u02' });
  return ctx;
}
const backupOf = (over: Record<string, unknown>): string => JSON.stringify({
  app: 'phonix', format: 1, exportedAt: '2026-11-30T00:00:00.000Z', household: { accent: 'us', dailyGoal: 1, sessionMinutes: null, musicVolume: 0.3, sfxVolume: 0.7 },
  profiles: [profile('p1')], progress: { p1: emptyProgress('p1') }, ...over,
});

describe('ProgressRepo backup', () => {
  it('exports the documented envelope without in-flight lessons', async () => {
    const { repo } = await seeded();
    const file = JSON.parse(await repo.exportAll()) as Record<string, unknown>;
    expect(Object.keys(file).sort()).toEqual(['app', 'exportedAt', 'format', 'household', 'profiles', 'progress']);
    expect(file.app).toBe('phonix');
    expect(file.format).toBe(1);
    expect(file.exportedAt).toBe('2023-11-14T22:13:20.000Z');
  });
  it('round-trips into a fresh device', async () => {
    const { repo } = await seeded();
    const json = await repo.exportAll();
    const other = make();
    await other.repo.importAll(json);
    expect(await other.repo.household()).toEqual(await repo.household());
    expect(await other.repo.profiles()).toEqual(await repo.profiles());
    expect((await other.repo.progress('p1')).stickers).toEqual(['w1-u01']);
    expect(await other.repo.inflight('p1')).toBeUndefined();
  });
  it('replaces what was on the device', async () => {
    const { repo } = await seeded();
    const other = make();
    await other.repo.saveProfile(profile('old', 'Old'));
    await other.repo.importAll(await repo.exportAll());
    expect((await other.repo.profiles()).map((p) => p.id)).toEqual(['p1']);
  });
  it('accepts an older progress record through the migration path', async () => {
    const migrations = { 1: (raw: Record<string, unknown>) => ({ ...raw, wordsRead: 9 }) };
    const migrating = new ProgressRepo(new MemoryKv(), createDiagnostics(new MemoryKv(), fixedClock('2026-11-30', 1)), { migrations });
    await migrating.importAll(backupOf({}));
    expect((await migrating.progress('p1')).wordsRead).toBe(9);
  });

  const bad: readonly (readonly [string, string])[] = [
    ['invalid JSON', '{nope'],
    ['a wrong app', backupOf({ app: 'other' })],
    ['an unknown format', backupOf({ format: 2 })],
    ['an unknown top-level field', backupOf({ extra: true })],
    ['progress under the wrong key', backupOf({ progress: { p1: emptyProgress('p2') } })],
    ['progress for a profile not in the file', backupOf({ progress: { zz: emptyProgress('zz') } })],
    ['unreadable progress', backupOf({ progress: { p1: { garbage: true } } })],
    ['duplicate explorers', backupOf({ profiles: [profile('p1'), profile('p1')] })],
    ['too many explorers', backupOf({ profiles: Array.from({ length: BACKUP_MAX_PROFILES + 1 }, (_, i) => profile(`p${i}`)), progress: {} })],
    ['an oversize file', backupOf({ exportedAt: 'x'.repeat(BACKUP_MAX_BYTES) })],
  ];
  it.each(bad)('rejects %s and leaves existing data untouched', async (_label, json) => {
    const { repo } = await seeded();
    await expect(repo.importAll(json)).rejects.toThrow();
    expect((await repo.profiles()).map((p) => p.id)).toEqual(['p1']);
    expect((await repo.progress('p1')).stickers).toEqual(['w1-u01']);
    expect((await repo.household()).accent).toBe('uk');
    expect(await repo.inflight('p1')).toEqual({ unitId: 'w1-u02' });
  });
});

describe('checkBackup', () => {
  it('returns the explorer names of a valid backup and writes nothing', async () => {
    const { checkBackup } = await import('./backup');
    const text = JSON.stringify({ app: 'phonix', format: 1, exportedAt: '2026-12-07T00:00:00.000Z', household: { accent: 'us', dailyGoal: 1, sessionMinutes: null, musicVolume: 0.3, sfxVolume: 0.7 },
      profiles: [{ id: 'a', name: '', owlColour: 'mint', level: 'basic', createdAt: '2026-12-01' }], progress: {} });
    expect(checkBackup(text)).toEqual(['mint owl']);
  });
  it('throws a plain message for a file that is not a backup', async () => {
    const { checkBackup } = await import('./backup');
    expect(() => checkBackup('{"app":"other","format":1}')).toThrow(/not a PhoniX backup/);
  });
  it('mergeAll joins the same explorer, adds new ones and keeps this device\'s settings', async () => {
    const { repo } = await seeded();
    const json = await repo.exportAll();
    const other = make();
    await other.repo.saveProfile(profile('p1', 'Avie'));
    await other.repo.saveProgress({ ...emptyProgress('p1'), stickers: ['w1-u02'], wordsRead: 9 });
    await other.repo.saveProfile(profile('p2', 'Ben'));
    await other.repo.mergeAll(json);
    expect((await other.repo.profiles()).map((p) => p.name)).toEqual(['Avie', 'Ben']);
    const joined = await other.repo.progress('p1');
    expect([...joined.stickers].sort()).toEqual(['w1-u01', 'w1-u02']);
    expect(joined.wordsRead).toBe(9);
    expect((await other.repo.household()).accent).toBe('us');
  });
  it('mergeAll refuses a bad file or too many explorers and writes nothing', async () => {
    const { repo } = await seeded();
    const before = await repo.exportAll();
    await expect(repo.mergeAll('{}')).rejects.toThrow(/not a PhoniX backup/);
    const crowd = Array.from({ length: BACKUP_MAX_PROFILES }, (_, i) => profile(`c${i}`));
    await expect(repo.mergeAll(backupOf({ profiles: crowd, progress: {} }))).rejects.toThrow(/One device can hold/);
    expect(await repo.exportAll()).toBe(before);
  });
});

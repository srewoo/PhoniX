import { describe, expect, it, vi } from 'vitest';
import { fixedClock } from '../util/clock';
import { createDiagnostics } from './diagnostics';
import { MemoryKv } from './memoryKv';
import { ProgressRepo } from './repo';
import { emptyProgress, type Profile } from './schema';

const profile = (id: string, name: string): Profile => ({ id, name, owlColour: 'mint', level: 'basic', createdAt: '2026-11-30' });

function make(migrations?: Record<number, (r: Record<string, unknown>) => Record<string, unknown>>) {
  const kv = new MemoryKv();
  const diagnostics = createDiagnostics(kv, fixedClock('2026-11-30', 1));
  return { kv, diagnostics, repo: new ProgressRepo(kv, diagnostics, { now: () => 42, migrations }) };
}

describe('ProgressRepo.updateProgress (lost update across tabs)', () => {
  it('re-reads storage so two repos sharing one KV both keep their changes', async () => {
    const { kv, diagnostics } = make();
    const tabA = new ProgressRepo(kv, diagnostics);
    const tabB = new ProgressRepo(kv, diagnostics);
    await tabA.updateProgress('p1', (p) => ({ ...p, stickers: [...p.stickers, 'w1-u02'] }));
    const next = await tabB.updateProgress('p1', (p) => ({ ...p, stickers: [...p.stickers, 'w1-u03'] }));
    expect(next.stickers).toEqual(['w1-u02', 'w1-u03']);
    expect((await tabA.progress('p1')).stickers).toEqual(['w1-u02', 'w1-u03']);
  });
  it('rejects an update that produces invalid progress and leaves storage alone', async () => {
    const { repo } = make();
    await repo.saveProgress({ ...emptyProgress('p1'), stickers: ['a'] });
    await expect(repo.updateProgress('p1', (p) => ({ ...p, playDays: ['nope'] }))).rejects.toThrow();
    expect((await repo.progress('p1')).stickers).toEqual(['a']);
  });
});

describe('ProgressRepo schema safety', () => {
  it('quarantines a v1 record with an unknown extra field instead of deleting it', async () => {
    const { repo, kv, diagnostics } = make();
    const stored = { ...emptyProgress('p1'), stickers: ['w1-u01'], futureField: 'from v1.1' };
    await kv.set('progress:p1', stored);
    const loaded = await repo.progress('p1');
    expect(loaded.profileId).toBe('p1');
    expect(await kv.get('quarantine:progress:p1:42')).toEqual(stored);
    expect((await diagnostics.list()).map((d) => d.kind)).toContain('progress-quarantined');
  });
  it('runs the migration hook before validating', async () => {
    const step = vi.fn((r: Record<string, unknown>) => {
      const { futureField: _drop, ...rest } = r;
      return rest;
    });
    const { repo, kv } = make({ 1: step });
    await kv.set('progress:p1', { ...emptyProgress('p1'), stickers: ['w1-u01'], futureField: 1 });
    expect((await repo.progress('p1')).stickers).toEqual(['w1-u01']);
    expect(step).toHaveBeenCalled();
    expect(await kv.get('quarantine:progress:p1:42')).toBeUndefined();
  });
});

describe('ProgressRepo profile list safety', () => {
  it('keeps the valid profiles and quarantines only the invalid one', async () => {
    const { repo, kv, diagnostics } = make();
    const bad = { ...profile('p2', 'Bo'), owlColour: 'teal' };
    await kv.set('profiles', [profile('p1', 'Ava'), bad, profile('p3', 'Cy')]);
    expect((await repo.profiles()).map((p) => p.id)).toEqual(['p1', 'p3']);
    expect(await kv.get('quarantine:profiles:42')).toEqual([bad]);
    expect((await diagnostics.list()).map((d) => d.kind)).toContain('profile-quarantined');
  });
  it('a save after a bad entry does not wipe the other explorers', async () => {
    const { repo, kv } = make();
    await kv.set('profiles', [profile('p1', 'Ava'), { id: 'p2', junk: true }]);
    await repo.saveProfile(profile('p4', 'Di'));
    expect((await repo.profiles()).map((p) => p.id)).toEqual(['p1', 'p4']);
  });
  it('restores the profile list from its backup when the whole list is unreadable', async () => {
    const { repo, kv } = make();
    await repo.saveProfile(profile('p1', 'Ava'));
    await repo.saveProfile(profile('p2', 'Bo'));
    await kv.set('profiles', 'garbage');
    expect((await repo.profiles()).map((p) => p.id)).toEqual(['p1']);
    expect(await kv.get('quarantine:profiles:42')).toBe('garbage');
  });
  it('edits a profile in place so the picker order is stable', async () => {
    const { repo } = make();
    await repo.saveProfile(profile('p1', 'Ava'));
    await repo.saveProfile(profile('p2', 'Bo'));
    await repo.saveProfile({ ...profile('p1', 'Ava'), level: 'advanced' });
    expect((await repo.profiles()).map((p) => p.id)).toEqual(['p1', 'p2']);
  });
});

describe('ProgressRepo memory board', () => {
  it('stores the dealt board and removes it with the profile', async () => {
    const { repo, kv } = make();
    await repo.saveProfile(profile('p1', 'Ava'));
    await repo.saveMemoryBoard('p1', { day: '2026-11-30' });
    expect(await repo.memoryBoard('p1')).toEqual({ day: '2026-11-30' });
    await repo.deleteProfile('p1');
    expect(await kv.get('memory:p1')).toBeUndefined();
  });
});

describe('ProgressRepo per-explorer delete (N1)', () => {
  it('rewrites the profile backup and removes that explorer quarantine entries only', async () => {
    const { repo, kv } = make();
    await repo.saveProfile(profile('p1', 'Ava'));
    await repo.saveProfile(profile('p2', 'Bo'));
    await kv.set('quarantine:progress:p1:5', { junk: 1 });
    await kv.set('quarantine:progress:p10:5', { junk: 10 });
    await kv.set('quarantine:progress:p2:5', { junk: 2 });
    await kv.set('quarantine:profiles:6', [{ id: 'p1', owlColour: 'teal' }, { id: 'p9', junk: true }]);
    await kv.set('quarantine:profiles:7', [{ id: 'p1', bad: true }]);
    await repo.deleteProfile('p1');
    expect(await kv.get('profiles:backup')).toEqual([profile('p2', 'Bo')]);
    expect(await kv.get('quarantine:progress:p1:5')).toBeUndefined();
    expect(await kv.get('quarantine:progress:p10:5')).toEqual({ junk: 10 });
    expect(await kv.get('quarantine:progress:p2:5')).toEqual({ junk: 2 });
    expect(await kv.get('quarantine:profiles:6')).toEqual([{ id: 'p9', junk: true }]);
    expect(await kv.get('quarantine:profiles:7')).toBeUndefined();
  });
});

import { BACKUP_MAX_PROFILES, parseBackup, serializeBackup } from './backup';
import type { Diagnostics } from './diagnostics';
import type { KeyValue } from './memoryKv';
import { mergeProfiles, mergeProgress } from './merge';
import { migrateRecord, PROGRESS_MIGRATIONS, type MigrationMap } from './migrate';
import {
  defaultHousehold, emptyProgress, HouseholdSchema, ProfileSchema, ProgressSchema,
  type Household, type Profile, type ProfileProgress,
} from './schema';

const keys = {
  household: 'household',
  profiles: 'profiles',
  profilesBackup: 'profiles:backup',
  progress: (id: string) => `progress:${id}`,
  backup: (id: string) => `progress:${id}:backup`,
  inflight: (id: string) => `inflight:${id}`,
  memory: (id: string) => `memory:${id}`,
  quarantinePrefix: (key: string) => `quarantine:${key}:`,
  quarantine: (key: string, at: number) => `quarantine:${key}:${at}`,
};

export interface RepoOptions {
  readonly now?: () => number;
  readonly migrations?: MigrationMap;
}

interface ProfileRead { readonly valid: Profile[]; readonly invalid: unknown[]; readonly readable: boolean }

function splitProfiles(raw: unknown): ProfileRead {
  if (!Array.isArray(raw)) return { valid: [], invalid: [], readable: false };
  const valid: Profile[] = [];
  const invalid: unknown[] = [];
  for (const item of raw) {
    const parsed = ProfileSchema.safeParse(item);
    if (parsed.success) valid.push(parsed.data);
    else invalid.push(item);
  }
  return { valid, invalid, readable: true };
}

export class ProgressRepo {
  private readonly now: () => number;
  private readonly migrations: MigrationMap;

  constructor(private readonly kv: KeyValue, private readonly diagnostics: Diagnostics, opts: RepoOptions = {}) {
    this.now = opts.now ?? Date.now;
    this.migrations = opts.migrations ?? PROGRESS_MIGRATIONS;
  }

  async household(): Promise<Household> {
    const parsed = HouseholdSchema.safeParse(await this.kv.get(keys.household));
    return parsed.success ? parsed.data : defaultHousehold();
  }

  async saveHousehold(h: Household): Promise<void> {
    await this.kv.set(keys.household, HouseholdSchema.parse(h));
  }

  /**
   * Parses each explorer on its own: one bad entry is quarantined, never allowed to hide the others.
   * An unreadable list falls back to the backup. Nothing that failed to parse is ever deleted.
   */
  async profiles(): Promise<Profile[]> {
    const raw = await this.kv.get(keys.profiles);
    if (raw === undefined) return [];
    const read = splitProfiles(raw);
    if (read.readable && read.invalid.length === 0) return read.valid;
    if (read.readable) {
      await this.quarantine(keys.profiles, read.invalid, 'profile-quarantined', `${read.invalid.length} entry(s)`);
      await this.kv.set(keys.profiles, read.valid);
      return read.valid;
    }
    await this.quarantine(keys.profiles, raw, 'profile-list-quarantined', 'list unreadable');
    const backup = splitProfiles(await this.kv.get(keys.profilesBackup));
    await this.kv.set(keys.profiles, backup.valid);
    return backup.valid;
  }

  async saveProfile(p: Profile): Promise<void> {
    const valid = ProfileSchema.parse(p);
    const current = await this.profiles();
    const exists = current.some((x) => x.id === valid.id);
    const next = exists ? current.map((x) => (x.id === valid.id ? valid : x)) : [...current, valid];
    await this.writeProfiles(current, next);
  }

  /** Removes the explorer everywhere on the device: list, backup list, progress, quarantine copies. */
  async deleteProfile(id: string): Promise<void> {
    const next = (await this.profiles()).filter((p) => p.id !== id);
    await this.kv.set(keys.profilesBackup, next);
    await this.kv.set(keys.profiles, next);
    const quarantined = await this.kv.keys(keys.quarantinePrefix(keys.progress(id)));
    const owned = [keys.progress(id), keys.backup(id), keys.inflight(id), keys.memory(id), ...quarantined];
    await Promise.all(owned.map((k) => this.kv.del(k)));
    await this.scrubQuarantinedProfiles(id);
  }

  /** Quarantined profile entries are raw data; drop the ones that carry this explorer's id. */
  private async scrubQuarantinedProfiles(id: string): Promise<void> {
    for (const key of await this.kv.keys(keys.quarantinePrefix(keys.profiles))) {
      const raw = await this.kv.get(key);
      if (!Array.isArray(raw)) continue;
      const kept = raw.filter((e: unknown) => !(typeof e === 'object' && e !== null && (e as { id?: unknown }).id === id));
      if (kept.length === raw.length) continue;
      if (kept.length === 0) await this.kv.del(key);
      else await this.kv.set(key, kept);
    }
  }

  private async writeProfiles(previous: Profile[], next: Profile[]): Promise<void> {
    if (previous.length > 0) await this.kv.set(keys.profilesBackup, previous);
    await this.kv.set(keys.profiles, next);
  }

  async progress(profileId: string): Promise<ProfileProgress> {
    const raw = await this.kv.get(keys.progress(profileId));
    if (raw === undefined) return emptyProgress(profileId);
    const current = ProgressSchema.safeParse(migrateRecord(raw, this.migrations));
    if (current.success) return current.data;
    return this.recover(profileId, raw);
  }

  /**
   * The unreadable record is moved to a quarantine key (never deleted), then the backup is restored
   * (written back so the bad read is not repeated) or the explorer starts fresh.
   */
  private async recover(profileId: string, raw: unknown): Promise<ProfileProgress> {
    await this.quarantine(keys.progress(profileId), raw, 'progress-quarantined', profileId);
    const backup = ProgressSchema.safeParse(migrateRecord(await this.kv.get(keys.backup(profileId)), this.migrations));
    if (backup.success) {
      await this.kv.set(keys.progress(profileId), backup.data);
      await this.noteBestEffort('progress-restored', profileId);
      return backup.data;
    }
    await this.kv.del(keys.progress(profileId));
    await this.noteBestEffort('progress-reset', profileId);
    return emptyProgress(profileId);
  }

  private async quarantine(key: string, value: unknown, kind: string, detail: string): Promise<void> {
    const at = this.now();
    await this.kv.set(keys.quarantine(key, at), value);
    await this.noteBestEffort(kind, `${detail} moved to ${keys.quarantine(key, at)}`);
  }

  /** Diagnostics must never block recovery, so a failed write is dropped after a console line. */
  private async noteBestEffort(kind: string, detail: string): Promise<void> {
    try {
      await this.diagnostics.record(kind, detail);
    } catch (error) {
      console.error('PhoniX diagnostic not stored', kind, detail, error);
    }
  }

  async saveProgress(p: ProfileProgress): Promise<void> {
    const valid = ProgressSchema.parse(p);
    const previous = ProgressSchema.safeParse(await this.kv.get(keys.progress(valid.profileId)));
    if (previous.success) await this.kv.set(keys.backup(valid.profileId), previous.data);
    await this.kv.set(keys.progress(valid.profileId), valid);
  }

  /**
   * Read-modify-write against storage, never against a copy held in memory, so a second tab's save is
   * not overwritten by a stale snapshot. `change` receives the freshest stored progress.
   */
  async updateProgress(profileId: string, change: (p: ProfileProgress) => ProfileProgress): Promise<ProfileProgress> {
    const next = ProgressSchema.parse(change(await this.progress(profileId)));
    await this.saveProgress(next);
    return next;
  }

  inflight(profileId: string): Promise<unknown> { return this.kv.get(keys.inflight(profileId)); }
  saveInflight(profileId: string, state: unknown): Promise<void> { return this.kv.set(keys.inflight(profileId), state); }
  clearInflight(profileId: string): Promise<void> { return this.kv.del(keys.inflight(profileId)); }
  memoryBoard(profileId: string): Promise<unknown> { return this.kv.get(keys.memory(profileId)); }
  saveMemoryBoard(profileId: string, board: unknown): Promise<void> { return this.kv.set(keys.memory(profileId), board); }
  clearAll(): Promise<void> { return this.kv.clear(); }

  /** Everything a grown-up needs to move to another device: household, explorers and their progress. Nothing else. */
  async exportAll(): Promise<string> {
    const profiles = await this.profiles();
    const entries = await Promise.all(profiles.map(async (p) => [p.id, await this.progress(p.id)] as const));
    const data = { household: await this.household(), profiles, progress: Object.fromEntries(entries) };
    return serializeBackup(data, new Date(this.now()).toISOString());
  }

  /**
   * Replaces everything on the device with a backup. The whole file is validated first (a bad file throws before any
   * write, leaving existing data untouched); only then is the store cleared and rewritten. A write failure after the
   * clear is thrown as is, never swallowed.
   */
  async importAll(json: string): Promise<void> {
    const data = parseBackup(json, this.migrations);
    await this.kv.clear();
    await this.kv.set(keys.household, data.household);
    await this.kv.set(keys.profiles, data.profiles);
    for (const p of Object.values(data.progress)) await this.kv.set(keys.progress(p.profileId), p);
  }

  /**
   * Adds a backup to what is already here: explorers with the same id are joined, others are added, settings stay as they are.
   * The whole file is validated before the first write. The explorer list is written last, so a failure part way through leaves
   * no explorer without their progress; running it again finishes the job.
   */
  async mergeAll(json: string): Promise<void> {
    const data = parseBackup(json, this.migrations);
    const mine = await this.profiles();
    const next = mergeProfiles(mine, data.profiles);
    if (next.length > BACKUP_MAX_PROFILES) throw new Error(`One device can hold ${BACKUP_MAX_PROFILES} explorers. This backup would make ${next.length}.`);
    for (const theirs of Object.values(data.progress)) {
      await this.updateProgress(theirs.profileId, (p) => mergeProgress(p, theirs));
    }
    await this.writeProfiles(mine, next);
  }
}

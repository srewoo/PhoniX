import { z } from 'zod';
import { migrateRecord, PROGRESS_MIGRATIONS, type MigrationMap } from './migrate';
import { HouseholdSchema, ProfileSchema, ProgressSchema, type Household, type Profile, type ProfileProgress } from './schema';

/** A backup file is read whole into memory, so both bounds are checked before and after parsing. */
export const BACKUP_MAX_BYTES = 5 * 1024 * 1024;
/** Room for a class and more: a device with more explorers than this could save a backup it cannot read back. */
export const BACKUP_MAX_PROFILES = 60;
export const BACKUP_APP = 'phonix';
export const BACKUP_FORMAT = 1;

export interface BackupData {
  readonly household: Household;
  readonly profiles: readonly Profile[];
  readonly progress: Readonly<Record<string, ProfileProgress>>;
}

/** Progress entries stay `unknown` here: each one goes through the migration path before its own strict parse. */
const BackupFileSchema = z.object({
  app: z.literal(BACKUP_APP),
  format: z.literal(BACKUP_FORMAT),
  exportedAt: z.string().max(40),
  household: HouseholdSchema,
  profiles: z.array(ProfileSchema).max(BACKUP_MAX_PROFILES),
  progress: z.record(z.string(), z.unknown()),
}).strict();

/** The JSON a grown-up saves. Never includes in-flight lessons, diagnostics or quarantined data. */
export function serializeBackup(data: BackupData, exportedAt: string): string {
  return JSON.stringify({ app: BACKUP_APP, format: BACKUP_FORMAT, exportedAt, ...data }, null, 2);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('This file is not a PhoniX backup (it is not valid JSON).');
  }
}

function parseProgress(
  key: string, raw: unknown, profileIds: ReadonlySet<string>, migrations: MigrationMap,
): ProfileProgress {
  if (!profileIds.has(key)) throw new Error(`Backup has progress for an explorer that is not in the file ("${key}").`);
  const parsed = ProgressSchema.safeParse(migrateRecord(raw, migrations));
  if (!parsed.success) throw new Error(`Backup progress for "${key}" is not readable.`);
  if (parsed.data.profileId !== key) throw new Error(`Backup progress for "${key}" belongs to a different explorer.`);
  return parsed.data;
}

/** Validates a whole backup and returns it; throws (writing nothing) on the first problem. */
export function parseBackup(text: string, migrations: MigrationMap): BackupData {
  if (new TextEncoder().encode(text).length > BACKUP_MAX_BYTES) throw new Error('This backup file is too large.');
  const file = BackupFileSchema.safeParse(parseJson(text));
  if (!file.success) throw new Error('This file is not a PhoniX backup this version can read.');
  const ids = new Set(file.data.profiles.map((p) => p.id));
  if (ids.size !== file.data.profiles.length) throw new Error('Backup lists the same explorer twice.');
  const progress: Record<string, ProfileProgress> = {};
  for (const [key, raw] of Object.entries(file.data.progress)) progress[key] = parseProgress(key, raw, ids, migrations);
  return { household: file.data.household, profiles: file.data.profiles, progress };
}

/**
 * The same validation the restore runs, with the default migrations and nothing written: lets the UI reject a bad file
 * before asking "replace everything?". Returns the names of the explorers in the backup; throws with a plain message.
 */
export function checkBackup(text: string): readonly string[] {
  return parseBackup(text, PROGRESS_MIGRATIONS).profiles.map((p) => p.name || `${p.owlColour} owl`);
}

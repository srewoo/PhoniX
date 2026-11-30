/**
 * Versioned migration chain for stored progress (spec section 10: "Schema migrations are versioned and tested").
 * Step N turns a record of version N-1 (or N) into version N. Step 1 is the identity for v1 records.
 * A new schema version adds one step here plus a test; old records are carried forward before validation.
 */
export type MigrationStep = (raw: Record<string, unknown>) => Record<string, unknown>;
export type MigrationMap = Readonly<Record<number, MigrationStep>>;

export const CURRENT_SCHEMA_VERSION = 1;

export const PROGRESS_MIGRATIONS: MigrationMap = {
  1: (raw) => raw,
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Runs every step from the stored version up to `target`. Newer or non-object records are returned untouched. */
export function migrateRecord(raw: unknown, migrations: MigrationMap = PROGRESS_MIGRATIONS, target = CURRENT_SCHEMA_VERSION): unknown {
  if (!isRecord(raw)) return raw;
  const stored = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1;
  if (stored > target) return raw;
  let current = raw;
  for (let v = Math.max(1, stored); v <= target; v++) {
    const step = migrations[v];
    if (!step) return current;
    current = step(current);
  }
  return current;
}

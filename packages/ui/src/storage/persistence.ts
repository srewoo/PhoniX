import { createDiagnostics, ProgressRepo, ResilientKv, type Clock, type Diagnostics, type KeyValue } from '@phonix/core';
import { createKv } from './dexieKv';

export interface Persistence {
  readonly repo: ProgressRepo;
  readonly diagnostics: Diagnostics;
  readonly persistent: boolean;
  /** Registers who to tell when a later read or write fails and the session drops to memory. */
  onLost(listener: (error: unknown) => void): void;
}

const describe = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/**
 * Opens device storage behind a ResilientKv. An open failure or any later storage failure is logged
 * (console plus diagnostics, never swallowed) and the session continues in memory (spec section 12).
 */
export async function openPersistence(clock: Clock, open?: () => Promise<KeyValue>): Promise<Persistence> {
  const opened = await createKv(open);
  let listener: ((error: unknown) => void) | null = null;
  let lost: { error: unknown } | null = null;
  const kv = opened.persistent
    ? new ResilientKv(opened.kv, (error, op, key) => {
      console.error(`PhoniX storage ${op} failed for ${key}; continuing in memory`, error);
      lost = { error };
      listener?.(error);
    })
    : opened.kv;
  const diagnostics = createDiagnostics(kv, clock);
  if (!opened.persistent) {
    console.error('PhoniX storage could not open; continuing in memory', opened.error);
    await diagnostics.record('storage-open-failed', describe(opened.error));
  }
  return {
    repo: new ProgressRepo(kv, diagnostics),
    diagnostics,
    persistent: opened.persistent,
    onLost: (fn) => {
      listener = fn;
      if (lost) fn(lost.error); // a failure before registration is still reported
    },
  };
}

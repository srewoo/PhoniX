import type { AppDeps } from './deps';

/** Records a diagnostic and never rejects, so a logging failure cannot break the action that caught an error. */
export async function safeRecord(deps: Pick<AppDeps, 'diagnostics'>, kind: string, e: unknown): Promise<void> {
  try {
    await deps.diagnostics.record(kind, e instanceof Error ? e.message : String(e));
  } catch (error) {
    console.error('PhoniX diagnostic not stored', kind, error);
  }
}

import { z } from 'zod';
import type { Clock } from '../util/clock';
import type { KeyValue } from './memoryKv';

export const MAX_DIAGNOSTICS = 100;
const KEY = 'diagnostics';
const EntrySchema = z.object({ at: z.number(), kind: z.string(), detail: z.string().max(300) });
export type DiagnosticEntry = z.output<typeof EntrySchema>;

export interface Diagnostics {
  /** Never rejects: a failed write goes to the console so the caller is never broken by logging. */
  record(kind: string, detail: string): Promise<void>;
  list(): Promise<DiagnosticEntry[]>;
  clear(): Promise<void>;
}

export function createDiagnostics(kv: KeyValue, clock: Clock): Diagnostics {
  const list = async (): Promise<DiagnosticEntry[]> => {
    const raw = await kv.get(KEY);
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((item: unknown) => {
      const parsed = EntrySchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  };
  return {
    list,
    async record(kind, detail) {
      const entry = { at: clock.now(), kind, detail: detail.slice(0, 300) };
      try {
        await kv.set(KEY, [entry, ...(await list())].slice(0, MAX_DIAGNOSTICS));
      } catch (error) {
        console.error('PhoniX diagnostics could not be stored', entry, error);
      }
    },
    async clear() { await kv.del(KEY); },
  };
}

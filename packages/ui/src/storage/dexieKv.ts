import Dexie, { type Table } from 'dexie';
import { MemoryKv, type KeyValue } from '@phonix/core';

interface Row { readonly key: string; readonly value: unknown }

class PhonixDb extends Dexie {
  kv!: Table<Row, string>;
  constructor() {
    super('phonix');
    this.version(1).stores({ kv: 'key' });
  }
}

class DexieKv implements KeyValue {
  constructor(private readonly db: PhonixDb) {}
  async get(key: string): Promise<unknown> { return (await this.db.kv.get(key))?.value; }
  async set(key: string, value: unknown): Promise<void> { await this.db.kv.put({ key, value }); }
  async del(key: string): Promise<void> { await this.db.kv.delete(key); }
  async clear(): Promise<void> { await this.db.kv.clear(); }
  async keys(prefix: string): Promise<string[]> { return this.db.kv.where('key').startsWith(prefix).primaryKeys(); }
}

async function openDexie(): Promise<KeyValue> {
  const db = new PhonixDb();
  await db.open();
  return new DexieKv(db);
}

export interface KvResult { readonly kv: KeyValue; readonly persistent: boolean; readonly error?: unknown }

/** Falls back to memory (this session only) when IndexedDB is blocked; the error is returned so it can be logged. */
export async function createKv(open: () => Promise<KeyValue> = openDexie): Promise<KvResult> {
  try {
    return { kv: await open(), persistent: true };
  } catch (error) {
    return { kv: new MemoryKv(), persistent: false, error };
  }
}

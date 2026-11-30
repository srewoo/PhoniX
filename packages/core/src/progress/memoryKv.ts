export interface KeyValue {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
  clear(): Promise<void>;
  /** Every stored key that starts with `prefix`. */
  keys(prefix: string): Promise<string[]>;
}

/** In-memory store: tests, and the session fallback when IndexedDB is unavailable. */
export class MemoryKv implements KeyValue {
  private readonly data = new Map<string, unknown>();
  async get(key: string): Promise<unknown> { return structuredClone(this.data.get(key)); }
  async set(key: string, value: unknown): Promise<void> { this.data.set(key, structuredClone(value)); }
  async del(key: string): Promise<void> { this.data.delete(key); }
  async clear(): Promise<void> { this.data.clear(); }
  async keys(prefix: string): Promise<string[]> { return [...this.data.keys()].filter((k) => k.startsWith(prefix)); }
}

import type { KeyValue } from './memoryKv';

export type FallbackListener = (error: unknown, op: string, key: string) => void;

/**
 * Wraps the device store. On the first failed operation it switches to an in-memory overlay for the rest of
 * the session (spec section 12: storage failure means in-memory mode, the child keeps playing) and tells the
 * listener once. Reads in memory mode prefer the overlay, then fall back to whatever the device still returns.
 */
export class ResilientKv implements KeyValue {
  private overlay: Map<string, unknown> | null = null;
  private readonly deleted = new Set<string>();
  private cleared = false;

  constructor(private readonly primary: KeyValue, private readonly onFallback: FallbackListener) {}

  get persistent(): boolean { return this.overlay === null; }

  async get(key: string): Promise<unknown> {
    const overlay = this.overlay;
    if (overlay) {
      if (overlay.has(key)) return structuredClone(overlay.get(key));
      if (this.cleared || this.deleted.has(key)) return undefined;
    }
    try {
      return await this.primary.get(key);
    } catch (error) {
      this.fail(error, 'get', key);
      return undefined;
    }
  }

  async set(key: string, value: unknown): Promise<void> {
    if (!this.overlay) {
      try { await this.primary.set(key, value); return; } catch (error) { this.fail(error, 'set', key); }
    }
    this.memory().set(key, structuredClone(value));
    this.deleted.delete(key);
  }

  async del(key: string): Promise<void> {
    if (!this.overlay) {
      try { await this.primary.del(key); return; } catch (error) { this.fail(error, 'del', key); }
    }
    this.memory().delete(key);
    this.deleted.add(key);
  }

  async clear(): Promise<void> {
    if (!this.overlay) {
      try { await this.primary.clear(); return; } catch (error) { this.fail(error, 'clear', '*'); }
    }
    this.memory().clear();
    this.deleted.clear();
    this.cleared = true;
  }

  async keys(prefix: string): Promise<string[]> {
    const overlay = this.overlay;
    let stored: string[] = [];
    if (!overlay || !this.cleared) {
      try { stored = await this.primary.keys(prefix); } catch (error) { this.fail(error, 'keys', prefix); }
    }
    const fromMemory = overlay ? [...overlay.keys()].filter((k) => k.startsWith(prefix)) : [];
    return [...new Set([...stored.filter((k) => !this.deleted.has(k)), ...fromMemory])];
  }

  private memory(): Map<string, unknown> {
    this.overlay ??= new Map();
    return this.overlay;
  }

  private fail(error: unknown, op: string, key: string): void {
    if (this.overlay) return;
    this.overlay = new Map();
    try {
      this.onFallback(error, op, key);
    } catch (listenerError) {
      console.error('PhoniX storage fallback listener failed', listenerError);
    }
  }
}

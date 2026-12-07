import type { Accent, Language } from '@phonix/core';
import type { AudioPort, PlayResult, SfxName } from './types';

export class FakeAudio implements AudioPort {
  readonly played: string[] = [];
  readonly sfxPlayed: SfxName[] = [];
  readonly preloaded: string[] = [];
  musicWorld: number | null = null;
  missing = new Set<string>();
  interrupted = new Set<string>();
  accent: Accent | null = null;
  language: Language | null = null;
  volumes: { readonly music: number; readonly sfx: number } | null = null;
  async preload(keys: readonly string[]): Promise<void> { this.preloaded.push(...keys); }
  /**
   * Opt-in realism: when set, a clip takes this many ms (fake timers) and a newer play() or stopVoice() cuts it off, like the
   * real engine. Unset (the default) clips finish instantly, which can never expose overlap or truncation.
   */
  clipMs: number | ((key: string) => number) | null = null;
  /** Clips that were cut off before they finished (only with `clipMs`). */
  readonly cutOff: string[] = [];
  private current: { readonly key: string; readonly finish: (r: PlayResult) => void } | null = null;
  async play(key: string): Promise<PlayResult> {
    this.played.push(key);
    this.interruptCurrent();
    if (this.interrupted.has(key)) return 'interrupted';
    if (this.missing.has(key)) return 'missing';
    const ms = typeof this.clipMs === 'function' ? this.clipMs(key) : this.clipMs;
    if (ms === null) return 'played';
    return new Promise<PlayResult>((resolve) => {
      const timer = setTimeout(() => { this.current = null; resolve('played'); }, ms);
      this.current = { key, finish: (r) => { clearTimeout(timer); resolve(r); } };
    });
  }
  private interruptCurrent(): void {
    const cur = this.current;
    this.current = null;
    if (cur) { this.cutOff.push(cur.key); cur.finish('interrupted'); }
  }
  stopVoice(): void { this.interruptCurrent(); }
  sfx(name: SfxName): void { this.sfxPlayed.push(name); }
  startMusic(worldId: number): void { this.musicWorld = worldId; }
  stopMusic(): void { this.musicWorld = null; }
  setVolumes(v: { readonly music: number; readonly sfx: number }): void { this.volumes = v; }
  setAccent(a: Accent): void { this.accent = a; }
  setLanguage(l: Language): void { this.language = l; }
}

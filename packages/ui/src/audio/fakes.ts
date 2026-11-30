import type { Accent } from '@phonix/core';
import type { AudioPort, PlayResult, SfxName } from './types';

export class FakeAudio implements AudioPort {
  readonly played: string[] = [];
  readonly sfxPlayed: SfxName[] = [];
  readonly preloaded: string[] = [];
  musicWorld: number | null = null;
  missing = new Set<string>();
  interrupted = new Set<string>();
  accent: Accent | null = null;
  volumes: { readonly music: number; readonly sfx: number } | null = null;
  async preload(keys: readonly string[]): Promise<void> { this.preloaded.push(...keys); }
  async play(key: string): Promise<PlayResult> {
    this.played.push(key);
    if (this.interrupted.has(key)) return 'interrupted';
    return this.missing.has(key) ? 'missing' : 'played';
  }
  stopVoice(): void {}
  sfx(name: SfxName): void { this.sfxPlayed.push(name); }
  startMusic(worldId: number): void { this.musicWorld = worldId; }
  stopMusic(): void { this.musicWorld = null; }
  setVolumes(v: { readonly music: number; readonly sfx: number }): void { this.volumes = v; }
  setAccent(a: Accent): void { this.accent = a; }
}

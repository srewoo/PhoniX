import type { Accent, Language } from '@phonix/core';

export type SfxName = 'tap' | 'right' | 'gentle' | 'done';
/** 'interrupted': a newer play() or stopVoice() cut this one off (or it never started). */
export type PlayResult = 'played' | 'tts' | 'missing' | 'interrupted';

export interface AudioPort {
  preload(keys: readonly string[]): Promise<void>;
  play(key: string): Promise<PlayResult>;
  stopVoice(): void;
  sfx(name: SfxName): void;
  startMusic(worldId: number): void;
  stopMusic(): void;
  setVolumes(v: { readonly music: number; readonly sfx: number }): void;
  setAccent(accent: Accent): void;
  /** Optional so existing ports need no change; absent means English only. */
  setLanguage?(language: Language): void;
}

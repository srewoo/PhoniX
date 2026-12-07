import { DEFAULT_LANGUAGE, type Accent, type Diagnostics, type Language } from '@phonix/core';
import { clipFile, clipFolder, isPhonemeKey, type Manifest } from '@phonix/audio';
import { createMusicBox } from './musicBox';
import { playSfx } from './sfx';
import type { AudioPort, PlayResult, SfxName } from './types';

interface Options {
  readonly manifest: Manifest;
  readonly accent: Accent;
  /** Teaching language; absent means English. */
  readonly language?: Language;
  readonly baseUrl: string;
  readonly diagnostics: Diagnostics;
  readonly createContext?: () => AudioContext;
  readonly fetchFn?: typeof fetch;
  readonly speak?: (text: string) => Promise<void>;
}

const MUSIC_DUCKED = 0.2;

export class AudioEngine implements AudioPort {
  private ctx: AudioContext | null = null;
  private buses: { voice: GainNode; sfx: GainNode; music: GainNode } | null = null;
  private readonly cache = new Map<string, Promise<AudioBuffer | null>>();
  private current: AudioBufferSourceNode | null = null;
  private music: ReturnType<typeof createMusicBox> | null = null;
  private accent: Accent;
  private language: Language;
  private volumes = { music: 0.3, sfx: 0.7 };
  private playToken = 0;

  constructor(private readonly opts: Options) { this.accent = opts.accent; this.language = opts.language ?? DEFAULT_LANGUAGE; }

  private ensure() {
    if (!this.ctx) {
      this.ctx = (this.opts.createContext ?? (() => new AudioContext()))();
      const make = (v: number) => { const g = this.ctx!.createGain(); g.gain.value = v; g.connect(this.ctx!.destination); return g; };
      this.buses = { voice: make(1), sfx: make(this.volumes.sfx), music: make(this.volumes.music) };
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return { ctx: this.ctx, buses: this.buses! };
  }

  private load(key: string): Promise<AudioBuffer | null> {
    const cacheKey = `${clipFolder(this.language, this.accent)}:${key}`; // English: `us:` / `uk:` as before
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;
    const file = clipFile(this.opts.manifest, key, this.accent, this.language);
    const fetchFn = this.opts.fetchFn ?? fetch;
    const pending = file ? this.fetchClip(key, file, cacheKey, fetchFn) : Promise.resolve(null);
    this.cache.set(cacheKey, pending);
    return pending;
  }

  /** Never rejects: a failure is recorded, the cache entry dropped so a later play retries. */
  private async fetchClip(key: string, file: string, cacheKey: string, fetchFn: typeof fetch): Promise<AudioBuffer | null> {
    try {
      const response = await fetchFn(`${this.opts.baseUrl}audio/${file}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await this.ensure().ctx.decodeAudioData(await response.arrayBuffer());
    } catch (error) {
      this.cache.delete(cacheKey);
      const message = error instanceof Error ? error.message : String(error);
      await this.note('audio-load-failed', `${key} (${this.accent}): ${message}`);
      return null;
    }
  }

  async preload(keys: readonly string[]): Promise<void> {
    await Promise.all([...new Set(keys)].map((k) => this.load(k)));
  }

  private duck(ducked: boolean, timeConstant: number): void {
    if (!this.ctx || !this.buses) return;
    const target = ducked ? this.volumes.music * MUSIC_DUCKED : this.volumes.music;
    this.buses.music.gain.setTargetAtTime(target, this.ctx.currentTime, timeConstant);
  }

  stopVoice(): void {
    const previous = this.current;
    this.current = null;
    if (previous) { previous.stop(); this.duck(false, 0.05); }
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }

  async play(key: string): Promise<PlayResult> {
    this.stopVoice(); // one voice at a time: a phoneme never overlaps a word
    const token = ++this.playToken;
    const buffer = await this.load(key);
    if (token !== this.playToken) return 'interrupted'; // superseded by a newer play()
    if (!buffer) return this.fallback(key);
    this.stopVoice();
    const { ctx, buses } = this.ensure();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(buses.voice);
    this.current = source;
    this.duck(true, 0.05);
    return new Promise<PlayResult>((resolve) => {
      source.onended = () => {
        // stopVoice() clears `current` before stopping, so a source that is no longer current was cut off.
        const finished = this.current === source;
        if (finished) { this.current = null; this.duck(false, 0.3); }
        resolve(finished ? 'played' : 'interrupted');
      };
      source.start();
    });
  }

  private async fallback(key: string): Promise<PlayResult> {
    await this.note('audio-missing', `${key} (${this.accent})`);
    if (isPhonemeKey(key) || !key.startsWith('word.') || !this.opts.speak) return 'missing';
    await this.opts.speak(key.slice('word.'.length));
    return 'tts';
  }

  /** Best effort: a diagnostics failure must never turn a missing clip into a failed lesson start. */
  private async note(kind: string, detail: string): Promise<void> {
    await this.opts.diagnostics.record(kind, detail).catch((e: unknown) => console.error('PhoniX diagnostic not stored', kind, e));
  }

  sfx(name: SfxName): void { const { ctx, buses } = this.ensure(); playSfx(ctx, buses.sfx, name); }

  startMusic(worldId: number): void {
    this.stopMusic();
    if (this.volumes.music <= 0) return;
    const { ctx, buses } = this.ensure();
    this.music = createMusicBox(ctx, buses.music, worldId);
    this.music.start();
  }

  stopMusic(): void { this.music?.stop(); this.music = null; }

  setVolumes(v: { readonly music: number; readonly sfx: number }): void {
    this.volumes = { ...v };
    if (this.buses) {
      this.buses.music.gain.value = this.current ? v.music * MUSIC_DUCKED : v.music;
      this.buses.sfx.gain.value = v.sfx;
    }
    if (v.music <= 0) this.stopMusic();
  }

  setAccent(accent: Accent): void { this.accent = accent; }

  /** Switches the clip folder; clips cached for the previous language stay cached under their own key. */
  setLanguage(language: Language): void { this.language = language; }
}

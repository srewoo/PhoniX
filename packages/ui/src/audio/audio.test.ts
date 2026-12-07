import { describe, expect, it, vi } from 'vitest';
import { createDiagnostics, fixedClock, MemoryKv } from '@phonix/core';
import { ManifestSchema } from '@phonix/audio';
import { AudioEngine } from './AudioEngine';

let autoEnd = true;
class FakeSource {
  buffer: unknown = null;
  onended: (() => void) | null = null;
  connect() { return this; }
  started = 0;
  start() { this.started += 1; if (autoEnd) setTimeout(() => this.onended?.(), 0); }
  stop() { setTimeout(() => this.onended?.(), 0); }
}
class FakeGain { gain = { value: 1, setTargetAtTime: vi.fn() }; connect() { return this; } }
const created: FakeSource[] = [];
class FakeContext {
  currentTime = 0; state = 'running'; destination = {};
  decodeAudioData = vi.fn(async () => ({ duration: 0.5 }));
  createBufferSource() { const s = new FakeSource(); created.push(s); return s; }
  createGain() { return new FakeGain(); }
  createOscillator() { return { connect() { return this; }, start() {}, stop() {}, frequency: { value: 0 }, type: 'sine' }; }
  resume = vi.fn(async () => undefined);
}

const manifest = ManifestSchema.parse({ version: 1, clips: {
  'phoneme.s': { us: { file: 'us/phoneme.s.m4a', status: 'draft' } },
  'word.sat': { us: { file: 'us/word.sat.m4a', status: 'draft' } },
} });

function make(fetchImpl?: () => Promise<Response>) {
  created.length = 0;
  const fetchFn = vi.fn(fetchImpl ?? (async () => new Response(new ArrayBuffer(8))));
  const speak = vi.fn(async () => undefined);
  const diagnostics = createDiagnostics(new MemoryKv(), fixedClock('2026-11-30'));
  const engine = new AudioEngine({ manifest, accent: 'us', baseUrl: './', diagnostics,
    createContext: () => new FakeContext() as unknown as AudioContext, fetchFn: fetchFn as unknown as typeof fetch, speak });
  return { engine, fetchFn, speak, diagnostics };
}

describe('AudioEngine', () => {
  it('preloads each clip once', async () => {
    const { engine, fetchFn } = make();
    await engine.preload(['phoneme.s', 'word.sat', 'phoneme.s']);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(fetchFn).toHaveBeenCalledWith('./audio/us/phoneme.s.m4a');
  });
  it('resolves play when the clip ends', async () => {
    const { engine } = make();
    await expect(engine.play('phoneme.s')).resolves.toBe('played');
  });
  it('falls back to speech for a missing word clip', async () => {
    const { engine, speak } = make();
    await expect(engine.play('word.cat')).resolves.toBe('tts');
    expect(speak).toHaveBeenCalledWith('cat');
  });
  it('never uses speech for a missing phoneme and records it', async () => {
    const { engine, speak, diagnostics } = make();
    await expect(engine.play('phoneme.zh')).resolves.toBe('missing');
    expect(speak).not.toHaveBeenCalled();
    expect((await diagnostics.list())[0]).toMatchObject({ kind: 'audio-missing', detail: 'phoneme.zh (us)' });
  });
  it('starts only the latest of two back-to-back plays and resolves the superseded one', async () => {
    const { engine } = make();
    const a = engine.play('phoneme.s');
    const b = engine.play('word.sat');
    await expect(Promise.all([a, b])).resolves.toEqual(['interrupted', 'played']);
    expect(created).toHaveLength(1);
    expect(created[0]?.started).toBe(1);
  });
  it('resolves interrupted when a playing clip is cut off by a newer play (M4)', async () => {
    const { engine } = make();
    autoEnd = false;
    try {
      const a = engine.play('phoneme.s');
      await vi.waitFor(() => expect(created[0]?.started).toBe(1));
      const b = engine.play('phoneme.s');
      await expect(a).resolves.toBe('interrupted');
      await vi.waitFor(() => expect(created).toHaveLength(2));
      created[1]?.onended?.();
      await expect(b).resolves.toBe('played');
    } finally {
      autoEnd = true;
    }
  });
  it('records a 404, returns missing for a phoneme, and retries on the next play', async () => {
    const { engine, fetchFn, diagnostics } = make(async () => new Response('no', { status: 404 }));
    await expect(engine.play('phoneme.s')).resolves.toBe('missing');
    expect((await diagnostics.list()).map((e) => e.kind)).toContain('audio-load-failed');
    expect((await diagnostics.list()).find((e) => e.kind === 'audio-load-failed')?.detail).toBe('phoneme.s (us): HTTP 404');
    await engine.play('phoneme.s');
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });
  it('falls back to speech when a word clip fails to load', async () => {
    const { engine, speak } = make(async () => { throw new Error('offline'); });
    await expect(engine.play('word.sat')).resolves.toBe('tts');
    expect(speak).toHaveBeenCalledWith('sat');
  });

  it('setLanguage changes the clip folder and the cache key; English stays on us/', async () => {
    created.length = 0;
    const es = ManifestSchema.parse({ version: 1, clips: {
      'phoneme.s': { us: { file: 'us/phoneme.s.m4a', status: 'draft' }, 'es-us': { file: 'es-us/phoneme.s.m4a', status: 'draft' } },
    } });
    const fetchFn = vi.fn(async () => new Response(new ArrayBuffer(8)));
    const speak = vi.fn(async () => undefined);
    const diagnostics = createDiagnostics(new MemoryKv(), fixedClock('2026-11-30'));
    const engine = new AudioEngine({ manifest: es, accent: 'us', baseUrl: './', diagnostics,
      createContext: () => new FakeContext() as unknown as AudioContext, fetchFn: fetchFn as unknown as typeof fetch, speak });
    await engine.preload(['phoneme.s']);
    expect(fetchFn).toHaveBeenLastCalledWith('./audio/us/phoneme.s.m4a');
    engine.setLanguage('es' as 'en');
    await engine.preload(['phoneme.s']);
    expect(fetchFn).toHaveBeenLastCalledWith('./audio/es-us/phoneme.s.m4a');
    engine.setLanguage('en');
    await engine.preload(['phoneme.s']); // cached under the English key: no new fetch
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });
});

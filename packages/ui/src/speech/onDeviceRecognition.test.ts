import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asCtor, globalCtor, installSpeechPack, langOf, listenForWord, matchesWord, micCheckSupport, type RecognizerCtor, type RecognizerLike,
} from './onDeviceRecognition';

interface Script { readonly alts?: readonly string[]; readonly error?: string; readonly silent?: boolean; readonly throwOnStart?: boolean }

/** A fake recogniser that records what the code set on it. */
function fake(script: Script, avail = 'available') {
  const made: FakeRec[] = [];
  class FakeRec implements RecognizerLike {
    lang = ''; processLocally = false; interimResults = true; continuous = true; maxAlternatives = 1;
    onresult: RecognizerLike['onresult'] = null; onerror: RecognizerLike['onerror'] = null; onend: RecognizerLike['onend'] = null;
    started = false; processLocallyAtStart: boolean | null = null; stopped = false; aborted = false;
    constructor() { made.push(this); }
    start() {
      if (script.throwOnStart) throw new Error('boom');
      this.started = true; this.processLocallyAtStart = this.processLocally;
      if (script.silent) return;
      queueMicrotask(() => {
        if (script.error) { this.onerror?.({ error: script.error }); return; }
        this.onresult?.({ results: { length: 1, 0: { length: script.alts?.length ?? 0, ...Object.fromEntries((script.alts ?? []).map((t, i) => [i, { transcript: t }])) } } });
        this.onend?.();
      });
    }
    stop() { this.stopped = true; this.onend?.(); }
    abort() { this.aborted = true; }
    static available = vi.fn(async () => avail);
    static install = vi.fn(async () => true);
  }
  return { Ctor: FakeRec as unknown as RecognizerCtor, made, FakeRec };
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('matchesWord', () => {
  it('ignores case and punctuation and finds the word among others', () => {
    expect(matchesWord('Cat', ['The CAT!'])).toBe(true);
  });
  it('accepts any alternative', () => {
    expect(matchesWord('ship', ['sit', 'a ship'])).toBe(true);
  });
  it('allows one edit for words of 4+ letters, not for short words', () => {
    expect(matchesWord('plane', ['plan'])).toBe(true);
    expect(matchesWord('plane', ['plains'])).toBe(false); // two edits
    expect(matchesWord('cat', ['cut'])).toBe(false);
    expect(matchesWord('cat', ['cat'])).toBe(true);
  });
  it('rejects empty targets and transcripts', () => {
    expect(matchesWord('', ['cat'])).toBe(false);
    expect(matchesWord('cat', [''])).toBe(false);
  });
});

describe('support detection', () => {
  it('maps availability states; downloading counts as downloadable', async () => {
    expect(await micCheckSupport('en-US', fake({}, 'available').Ctor)).toBe('available');
    expect(await micCheckSupport('en-US', fake({}, 'downloadable').Ctor)).toBe('downloadable');
    expect(await micCheckSupport('en-US', fake({}, 'downloading').Ctor)).toBe('downloadable');
    expect(await micCheckSupport('en-US', fake({}, 'unavailable').Ctor)).toBe('unavailable');
  });
  it('asks for on-device processing in the household language', async () => {
    const { Ctor, FakeRec } = fake({});
    await micCheckSupport('en-GB', Ctor);
    expect(FakeRec.available).toHaveBeenCalledWith({ langs: ['en-GB'], processLocally: true });
  });
  it('is unavailable with no constructor and when available() throws', async () => {
    expect(await micCheckSupport('en-US', null)).toBe('unavailable');
    const { Ctor, FakeRec } = fake({});
    FakeRec.available.mockRejectedValueOnce(new Error('x'));
    expect(await micCheckSupport('en-US', Ctor)).toBe('unavailable');
  });
  it('installSpeechPack resolves true, and false on failure or no support', async () => {
    const { Ctor, FakeRec } = fake({});
    expect(await installSpeechPack('en-US', Ctor)).toBe(true);
    expect(FakeRec.install).toHaveBeenCalledWith({ langs: ['en-US'], processLocally: true });
    FakeRec.install.mockRejectedValueOnce(new Error('x'));
    expect(await installSpeechPack('en-US', Ctor)).toBe(false);
    expect(await installSpeechPack('en-US', null)).toBe(false);
  });
  it('langOf maps the household accent', () => {
    expect(langOf('us')).toBe('en-US');
    expect(langOf('uk')).toBe('en-GB');
  });
});

describe('constructor detection', () => {
  it('rejects a constructor without processLocally or the static methods', () => {
    class Old { start() {} stop() {} abort() {} static available() {} static install() {} }
    expect(asCtor(Old)).toBeNull();
    expect(asCtor({})).toBeNull();
  });
  it('accepts a constructor that exposes processLocally on its prototype (as Chrome 139+ does)', () => {
    class Modern { get processLocally() { return false; } set processLocally(_v: boolean) {} start() {} stop() {} abort() {} static available() {} static install() {} }
    expect(asCtor(Modern)).toBe(Modern);
  });
  it('never touches webkitSpeechRecognition, and reads only the unprefixed global', async () => {
    const getter = vi.fn(() => fake({}).Ctor);
    Object.defineProperty(globalThis, 'webkitSpeechRecognition', { configurable: true, get: getter });
    try {
      expect(globalCtor()).toBeNull();
      expect(await micCheckSupport('en-US')).toBe('unavailable');
      expect(await listenForWord('cat', 'en-US')).toEqual({ error: 'unsupported' });
      expect(getter).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(globalThis, 'webkitSpeechRecognition');
    }
  });
});

describe('listenForWord', () => {
  it('heard: sets processLocally before start, no interim results, 5 alternatives', async () => {
    const { Ctor, made } = fake({ alts: ['cat'] });
    expect(await listenForWord('cat', 'en-GB', { ctor: Ctor })).toEqual({ heard: true, transcript: 'cat' });
    const rec = made[0];
    expect(rec?.processLocallyAtStart).toBe(true);
    expect(rec?.interimResults).toBe(false);
    expect(rec?.maxAlternatives).toBe(5);
    expect(rec?.lang).toBe('en-GB');
  });
  it('not heard', async () => {
    const { Ctor } = fake({ alts: ['dog', 'dig'] });
    expect(await listenForWord('cat', 'en-US', { ctor: Ctor })).toEqual({ heard: false, transcript: 'dog' });
  });
  it('silence is not heard, not an error', async () => {
    expect(await listenForWord('cat', 'en-US', { ctor: fake({ error: 'no-speech' }).Ctor })).toEqual({ heard: false, transcript: '' });
  });
  it('errors are reported, including language-not-supported and a throwing start()', async () => {
    expect(await listenForWord('cat', 'en-US', { ctor: fake({ error: 'language-not-supported' }).Ctor })).toEqual({ error: 'language-not-supported' });
    expect(await listenForWord('cat', 'en-US', { ctor: fake({ throwOnStart: true }).Ctor })).toEqual({ error: 'boom' });
  });
  it('unsupported: no constructor gives an error and starts nothing', async () => {
    expect(await listenForWord('cat', 'en-US', { ctor: null })).toEqual({ error: 'unsupported' });
  });
  it('times out after about 5 s by stopping the recogniser', async () => {
    vi.useFakeTimers();
    const { Ctor, made } = fake({ silent: true });
    const p = listenForWord('cat', 'en-US', { ctor: Ctor });
    await vi.advanceTimersByTimeAsync(4900);
    expect(made[0]?.stopped).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(made[0]?.stopped).toBe(true);
    expect(await p).toEqual({ heard: false, transcript: '' });
  });
});

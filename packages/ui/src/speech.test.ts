import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pickLocalVoice, speakWord } from './speech';

type Voice = { name: string; lang: string; localService: boolean };
const v = (name: string, lang: string, localService: boolean) => ({ name, lang, localService }) as SpeechSynthesisVoice & Voice;

class FakeUtterance {
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  voice: Voice | null = null;
  lang = '';
  rate = 1;
  constructor(readonly text: string) {}
}

function install(voices: Voice[], speak: (u: FakeUtterance) => void) {
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  vi.stubGlobal('speechSynthesis', { getVoices: () => voices, speak });
}

describe('speakWord', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const local = [v('Local', 'en-US', true)];

  it('resolves on end', async () => {
    install(local, (u) => queueMicrotask(() => u.onend?.()));
    await expect(speakWord('cat')).resolves.toBeUndefined();
  });
  it('resolves on error (cancel)', async () => {
    install(local, (u) => queueMicrotask(() => u.onerror?.()));
    await expect(speakWord('cat')).resolves.toBeUndefined();
  });
  it('resolves after the 4s timeout when neither event fires', async () => {
    install(local, () => undefined);
    let done = false;
    void speakWord('cat').then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(3900);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(done).toBe(true);
  });
  it('resolves when speak throws', async () => {
    install(local, () => { throw new Error('boom'); });
    await expect(speakWord('cat')).resolves.toBeUndefined();
  });
  it('does not speak without a local voice', async () => {
    const speak = vi.fn();
    install([v('Cloud', 'en-US', false)], speak);
    await speakWord('cat');
    expect(speak).not.toHaveBeenCalled();
  });
  it('does not speak when voices have not loaded', async () => {
    const speak = vi.fn();
    install([], speak);
    await speakWord('cat');
    expect(speak).not.toHaveBeenCalled();
  });
  it('uses the local voice for the accent', async () => {
    let used: Voice | null = null;
    install([v('US', 'en-US', true), v('UK', 'en-GB', true)], (u) => { used = u.voice; u.onend?.(); });
    await speakWord('cat', 'uk');
    expect(used).toMatchObject({ name: 'UK' });
  });
});

describe('pickLocalVoice', () => {
  it('prefers accent match, falls back to any local English, ignores non-local', () => {
    const voices = [v('Net', 'en-GB', false), v('US', 'en_US', true), v('Fr', 'fr-FR', true)];
    expect(pickLocalVoice(voices, 'us')?.name).toBe('US');
    expect(pickLocalVoice(voices, 'uk')?.name).toBe('US');
    expect(pickLocalVoice([v('Fr', 'fr-FR', true)], 'us')).toBeNull();
  });
});

import type { Accent } from '@phonix/core';

const SPEAK_TIMEOUT_MS = 4000;
const LANG: Record<Accent, string> = { us: 'en-US', uk: 'en-GB' };

/** Only on-device voices: a network voice would send the word off the device. */
export function pickLocalVoice(voices: readonly SpeechSynthesisVoice[], accent: Accent): SpeechSynthesisVoice | null {
  const local = voices.filter((v) => v.localService === true);
  const lang = LANG[accent].toLowerCase();
  const exact = local.find((v) => v.lang.toLowerCase().replace('_', '-') === lang);
  return exact ?? local.find((v) => v.lang.toLowerCase().startsWith('en')) ?? null;
}

/**
 * Speaks with a local voice only. Resolves immediately when none exists, and otherwise on end,
 * on error (Chrome fires error on cancel), when speak throws, or after a safety timeout.
 */
export function speakWord(text: string, accent: Accent = 'us'): Promise<void> {
  return new Promise((resolve) => {
    if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return resolve();
    const voice = pickLocalVoice(speechSynthesis.getVoices(), accent);
    if (!voice) return resolve();
    const timer = setTimeout(resolve, SPEAK_TIMEOUT_MS);
    const done = () => { clearTimeout(timer); resolve(); };
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.85;
    utterance.onend = done;
    utterance.onerror = done;
    try { speechSynthesis.speak(utterance); } catch { done(); }
  });
}

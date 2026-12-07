import type { Accent } from '@phonix/core';

/**
 * On-device "read it aloud" check. Audio never leaves the device: every recogniser is created with `processLocally = true`,
 * and if the browser cannot promise that (no unprefixed SpeechRecognition, or no on-device language pack) the feature is
 * simply unavailable. There is deliberately no fallback to the browser's default (server-based) recognition, and the
 * prefixed `webkitSpeechRecognition` is never read.
 */

export type Support = 'available' | 'downloadable' | 'unavailable';
export type Heard = { readonly heard: boolean; readonly transcript: string } | { readonly error: string };

/** BCP-47 tag for the household accent. */
export const langOf = (accent: Accent): string => (accent === 'uk' ? 'en-GB' : 'en-US');

/** The parts of a SpeechRecognition result we read. */
interface Alternative { readonly transcript: string }
interface ResultLike { readonly length: number; readonly [index: number]: Alternative | undefined }
interface ResultEvent { readonly results: { readonly length: number; readonly [index: number]: ResultLike | undefined } }
interface ErrorEvent { readonly error?: string }

/** The minimal instance surface we use (Chrome 139+ unprefixed API). */
export interface RecognizerLike {
  lang: string;
  processLocally: boolean;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: ResultEvent) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

/** The constructor plus the static availability/install methods. */
export interface RecognizerCtor {
  new (): RecognizerLike;
  available(opts: { langs: string[]; processLocally: boolean }): Promise<string>;
  install(opts: { langs: string[]; processLocally: boolean }): Promise<boolean>;
}

const isFn = (v: unknown): v is (...a: never[]) => unknown => typeof v === 'function';

/** Narrows `unknown` to a usable on-device constructor, or null. Feature-detects every member we call. */
export function asCtor(c: unknown): RecognizerCtor | null {
  if (!isFn(c)) return null;
  const proto: unknown = (c as { prototype?: unknown }).prototype;
  const stat = c as unknown as Record<string, unknown>;
  if (typeof proto !== 'object' || proto === null) return null;
  const p = proto as Record<string, unknown>;
  if (!isFn(stat['available']) || !isFn(stat['install'])) return null;
  if (!isFn(p['start']) || !isFn(p['stop']) || !isFn(p['abort'])) return null;
  if (!('processLocally' in p)) return null; // older Chrome has SpeechRecognition but only server-based
  return c as unknown as RecognizerCtor;
}

/** The unprefixed global only. */
export function globalCtor(): RecognizerCtor | null {
  return asCtor((globalThis as Record<string, unknown>)['SpeechRecognition']);
}

/** Whether the on-device check can run now. Any failure means "unavailable", never a cloud fallback. */
export async function micCheckSupport(lang: string, ctor: RecognizerCtor | null = globalCtor()): Promise<Support> {
  if (!ctor) return 'unavailable';
  try {
    const s = await ctor.available({ langs: [lang], processLocally: true });
    return s === 'available' ? 'available' : s === 'downloadable' || s === 'downloading' ? 'downloadable' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

/** Downloads the on-device language pack (needs a user gesture). Resolves false on any failure. */
export async function installSpeechPack(lang: string, ctor: RecognizerCtor | null = globalCtor()): Promise<boolean> {
  if (!ctor) return false;
  try {
    return (await ctor.install({ langs: [lang], processLocally: true })) === true;
  } catch {
    return false;
  }
}

const normalise = (s: string): string => s.toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();

/** True when the two strings are within one insertion, deletion or substitution. */
function withinOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.slice(i) === long.slice(i + 1);
}

/** Lenient match: the target is among the words, or (4+ letters) one edit away from a word. */
export function matchesWord(target: string, alternatives: readonly string[]): boolean {
  const word = normalise(target);
  if (!word) return false;
  return alternatives.some((alt) => normalise(alt).split(' ').some((t) => t === word || (word.length >= 4 && withinOne(t, word))));
}

export interface ListenOptions {
  readonly ctor?: RecognizerCtor | null;
  /** Stop listening after this long (default 5000 ms). */
  readonly timeoutMs?: number;
}

const GRACE_MS = 1500;

/** Listens once for `target`. Never throws; a failure is `{ error }` ("not available now"). */
export function listenForWord(target: string, lang: string, opts: ListenOptions = {}): Promise<Heard> {
  const Ctor = opts.ctor === undefined ? globalCtor() : opts.ctor;
  if (!Ctor) return Promise.resolve({ error: 'unsupported' });
  return new Promise<Heard>((resolve) => {
    let rec: RecognizerLike;
    const alternatives: string[] = [];
    let done = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = (r: Heard) => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      resolve(r);
    };
    const finishHeard = () => finish({ heard: matchesWord(target, alternatives), transcript: alternatives[0] ?? '' });
    try {
      rec = new Ctor();
      rec.lang = lang;
      rec.processLocally = true; // must be set before start(): the whole point of this module
      rec.interimResults = false;
      rec.continuous = false;
      rec.maxAlternatives = 5;
      rec.onresult = (e) => {
        for (let i = 0; i < e.results.length; i++) {
          const r = e.results[i];
          for (let j = 0; r && j < r.length; j++) { const t = r[j]?.transcript; if (t) alternatives.push(t); }
        }
      };
      rec.onerror = (e) => {
        const code = e.error ?? 'unknown';
        if (code === 'no-speech') finishHeard(); // silence is a normal outcome, not a failure
        else finish({ error: code });
      };
      rec.onend = finishHeard;
      rec.start();
    } catch (e) {
      return finish({ error: e instanceof Error ? e.message : 'start-failed' });
    }
    timers.push(setTimeout(() => {
      try { rec.stop(); } catch { /* already stopped */ }
      timers.push(setTimeout(() => { try { rec.abort(); } catch { /* ignore */ } finishHeard(); }, GRACE_MS));
    }, opts.timeoutMs ?? 5000));
  });
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { createRng } from '@phonix/core';
import type { AudioPort } from '../audio/types';
import { soundKey } from '../games/reveal';
import { useMarkWait, type MarkChoice } from '../components/useMarkWait';

/** The "your turn" pause before each sound is played, per pass (the second pass is quicker). */
export const PASS_PAUSE_MS = [2000, 1200] as const;
/** A breath after each sound, before the next one appears. */
export const SOUND_GAP_MS = 250;
/** Without a spoken line (Advanced) the written one stays up this long before the first sound, and before "Faster!". */
export const READ_MS = 1500;

/** With a grown-up listening, how long the "Your turn - say it!" moment waits for a tap before moving on by itself. */
export const MARK_MS = 6000;

export type SpeedMode = 'intro' | 'your-turn' | 'listen' | 'faster' | 'mark';

export interface SpeedView {
  readonly mode: SpeedMode;
  /** 0 for the first pass, 1 for the second. */
  readonly pass: 0 | 1;
  readonly index: number;
  readonly total: number;
  /** The grapheme on screen, or null while the instruction or "Faster!" is up. */
  readonly sound: string | null;
  readonly pauseMs: number;
  /** Changes for every sound shown, so the countdown restarts. */
  readonly step: number;
}

interface Options {
  readonly audio: AudioPort;
  readonly sounds: readonly string[];
  /** Seeds the second pass's shuffle. */
  readonly seed: number;
  /** Speak the instruction and "Faster!" (Basic, Intermediate); Advanced reads them. */
  readonly spoken: boolean;
  readonly onDone: () => void;
  /** Short lessons: one pass only (default 2). */
  readonly passes?: 1 | 2;
  /** A grown-up is listening: after each sound in the first pass, a "Your turn - say it!" moment they can mark. */
  readonly listening?: boolean;
  /** Say "Your turn. Say it!" at the moment (Basic only; above Basic it is written). */
  readonly sayIt?: boolean;
  /** The grown-up tapped "Try again" on this sound (grapheme id). */
  readonly onAgain?: (sound: string) => void;
}

/** The same sounds in a different order (any order if there is only one). */
export function reshuffle(sounds: readonly string[], seed: number): string[] {
  const rng = createRng(seed);
  for (let tries = 0; tries < 5; tries++) {
    const next = rng.shuffle(sounds);
    if (next.join() !== sounds.join()) return next;
  }
  return sounds.length > 1 ? [...sounds.slice(1), sounds[0] as string] : [...sounds];
}

interface Runner {
  readonly audio: AudioPort;
  readonly sounds: readonly string[];
  readonly second: readonly string[];
  readonly spoken: boolean;
  readonly sayIt: boolean;
  readonly live: () => boolean;
  readonly wait: (ms: number) => Promise<void>;
  readonly show: (view: SpeedView) => void;
  /** True only while the "your turn" pause is running, the only time "Hear it" may cut it short. */
  readonly setPausing: (on: boolean) => void;
  readonly passes: 1 | 2;
  readonly listening: boolean;
  readonly markWait: (ms: number) => Promise<MarkChoice>;
  readonly onAgain: (sound: string) => void;
}

/**
 * "Your turn - say it!" after a sound has played, for a grown-up who is sitting with the child. They tap "Said it" or
 * "Try again" (the sound plays once more, another turn); with no tap it moves on by itself. Never scored.
 */
async function markTurn(r: Runner, shown: Omit<SpeedView, 'mode'>, sound: string, key: string): Promise<void> {
  for (let attempt = 0; r.live(); attempt++) {
    r.show({ ...shown, mode: 'mark', pauseMs: MARK_MS, step: shown.step * 10 + attempt });
    if (r.sayIt) await r.audio.play('instruction.say-it');
    if (!r.live()) return;
    const choice = await r.markWait(MARK_MS);
    if (choice !== 'again' || !r.live()) return;
    r.onAgain(sound);
    r.show({ ...shown, mode: 'listen' });
    await r.audio.play(key);
  }
}

/** One pass: each sound is shown, given the pause to say it, then played. */
async function drill(r: Runner, order: readonly string[], pass: 0 | 1): Promise<void> {
  const total = order.length;
  for (const [index, sound] of order.entries()) {
    const key = soundKey(sound);
    if (!r.live() || !key) continue;
    const pauseMs = PASS_PAUSE_MS[pass];
    const shown = { pass, index, total, sound, pauseMs, step: pass * 100 + index + 1 };
    r.show({ ...shown, mode: 'your-turn' });
    r.setPausing(true);
    await r.wait(pauseMs);
    r.setPausing(false);
    if (!r.live()) return;
    r.show({ ...shown, mode: 'listen' });
    await r.audio.play(key);
    if (r.listening && pass === 0 && r.live()) await markTurn(r, shown, sound, key);
    if (r.live()) await r.wait(SOUND_GAP_MS);
  }
}

/** The whole sequence: instruction, pass 1, "Faster!", pass 2. Resolves true when it ran to the end. */
async function runSpeed(r: Runner): Promise<boolean> {
  const say = async (key: string) => { if (r.spoken) await r.audio.play(key); else await r.wait(READ_MS); };
  const total = r.sounds.length;
  await say('instruction.speed');
  if (!r.live()) return false;
  await drill(r, r.sounds, 0);
  if (!r.live()) return false;
  if (r.passes === 1) return true;
  r.show({ mode: 'faster', pass: 1, index: 0, total, sound: null, pauseMs: PASS_PAUSE_MS[1], step: 99 });
  await say('instruction.speed-faster');
  if (!r.live()) return false;
  await drill(r, r.second, 1);
  return r.live();
}

/**
 * Runs the drill: instruction once, pass 1 (show a sound, a long pause to say it, then play it), "Faster!", pass 2
 * (reshuffled, shorter pause), then `onDone`. `hearNow` cuts the current pause short so the sound plays at once.
 * It writes nothing: no answers, no score.
 */
export function useSpeedRun(opts: Options): { view: SpeedView; hearNow: () => void; markReady: boolean; mark: (c: 'said' | 'again') => void } {
  const { audio, sounds, seed, spoken, onDone } = opts;
  const passes = opts.passes ?? 2;
  const listening = opts.listening === true;
  const sayIt = opts.sayIt === true;
  const { wait: markWait, choose, cancel: cancelMark, waiting: markReady } = useMarkWait();
  const againRef = useRef(opts.onAgain);
  againRef.current = opts.onAgain;
  const total = sounds.length;
  const [view, setView] = useState<SpeedView>({ mode: 'intro', pass: 0, index: 0, total, sound: null, pauseMs: PASS_PAUSE_MS[0], step: 0 });
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; resolve: () => void } | null>(null);
  const pausing = useRef(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const second = useMemo(() => reshuffle(sounds, seed), [sounds, seed]);

  useEffect(() => {
    let live = true;
    const wait = (ms: number) => new Promise<void>((resolve) => {
      pending.current = { timer: setTimeout(() => { pending.current = null; resolve(); }, ms), resolve };
    });
    const runner: Runner = { audio, sounds, second, spoken, live: () => live, wait, show: setView, setPausing: (on) => { pausing.current = on; },
      sayIt, passes, listening, markWait, onAgain: (sound) => againRef.current?.(sound) };
    // A failing audio device must not trap the child in an optional warm-up.
    runSpeed(runner).then((finished) => { if (finished) doneRef.current(); }, () => { if (live) doneRef.current(); });
    return () => {
      live = false;
      if (pending.current) clearTimeout(pending.current.timer);
      cancelMark();
    };
  }, [audio, sounds, second, spoken, sayIt, passes, listening, markWait, cancelMark]);

  const hearNow = () => {
    const p = pending.current;
    if (!p || !pausing.current) return;
    clearTimeout(p.timer);
    pending.current = null;
    p.resolve();
  };
  return { view, hearNow, markReady, mark: (c) => void choose(c) };
}

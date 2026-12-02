import { useCallback, useEffect, useState } from 'react';

/** Seconds each stroke takes in "Show me", and the pause between strokes. */
export const DEMO_STROKE_S = 1.1;
export const DEMO_GAP_S = 0.35;
const TICK_MS = 40;

export type DemoMode = 'off' | 'playing' | 'static';

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface Demo {
  readonly mode: DemoMode;
  /** While playing: seconds since the start. */
  readonly seconds: number;
  readonly start: () => void;
  readonly stop: () => void;
}

/**
 * "Show me": an animated demonstration of the stroke order. With reduced motion there is no animation at all: it switches to
 * a static picture of every stroke, numbered, with arrows. `strokes` is how many strokes the letter has.
 */
export function useTraceDemo(strokes: number): Demo {
  const [mode, setMode] = useState<DemoMode>('off');
  const [seconds, setSeconds] = useState(0);
  const total = strokes * (DEMO_STROKE_S + DEMO_GAP_S);
  useEffect(() => {
    if (mode !== 'playing') return;
    const id = setInterval(() => setSeconds((s) => s + TICK_MS / 1000), TICK_MS);
    return () => clearInterval(id);
  }, [mode]);
  useEffect(() => {
    if (mode === 'playing' && seconds > total + 0.6) { setMode('off'); setSeconds(0); }
  }, [mode, seconds, total]);
  const start = useCallback(() => { setSeconds(0); setMode(prefersReducedMotion() ? 'static' : 'playing'); }, []);
  const stop = useCallback(() => { setMode('off'); setSeconds(0); }, []);
  return { mode, seconds, start, stop };
}

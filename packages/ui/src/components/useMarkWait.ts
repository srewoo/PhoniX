import { useCallback, useRef, useState } from 'react';

export type MarkChoice = 'said' | 'again' | 'timeout';

/**
 * A pause that a grown-up can end with "Said it" or "Try again" and that always ends by itself (`ms`), so the child is never
 * held up waiting for a tap. `choose` returns false when nothing is waiting.
 */
export function useMarkWait() {
  const pending = useRef<((c: MarkChoice) => void) | null>(null);
  const [waiting, setWaiting] = useState(false);
  const wait = useCallback((ms: number) => new Promise<MarkChoice>((resolve) => {
    pending.current?.('timeout'); // a stale wait (its screen moved on) must not swallow this one's tap
    const timer = setTimeout(() => done('timeout'), ms);
    const done = (c: MarkChoice) => {
      clearTimeout(timer);
      if (pending.current === done) { pending.current = null; setWaiting(false); }
      resolve(c);
    };
    pending.current = done;
    setWaiting(true);
  }), []);
  const choose = useCallback((c: Exclude<MarkChoice, 'timeout'>) => {
    const p = pending.current;
    if (!p) return false;
    p(c);
    return true;
  }, []);
  /** Ends any pause now (as a timeout) so an unmounting screen leaves no timer behind. */
  const cancel = useCallback(() => pending.current?.('timeout'), []);
  return { wait, choose, cancel, waiting };
}

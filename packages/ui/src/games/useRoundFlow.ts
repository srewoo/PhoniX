import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameProps } from './types';

/** again: first miss (gentle, try again); reveal: second miss, the answer is shown and said, then the game moves on. */
export type Feedback = 'idle' | 'right' | 'again' | 'reveal';
export const NEXT_DELAY_MS = 700;
/** Gap between the gentle "try again" sound and the replayed prompt, so the two do not overlap. */
export const WRONG_REPLAY_DELAY_MS = 450;
/** How long the shown answer stays after it has been said, before the next round. */
export const REVEAL_HOLD_MS = 1200;
/** Misses before the answer is shown: guessing every option in turn is never needed (and never scores). */
export const MAX_TRIES = 2;

export interface RoundFlowOptions<R> {
  /** After the first miss, once the gentle sound has played: e.g. replay the prompt (spec section 5). */
  readonly onWrong?: (round: R) => void;
  /** After the second miss: say the answer, sounding it out. The round advances when this settles. */
  readonly onReveal?: (round: R) => Promise<unknown> | void;
  /**
   * Right away after a right answer, e.g. say the word now that the child has answered. When it returns a promise the next
   * round waits for it (then NEXT_DELAY_MS), so the line is never cut off by the next round's prompt.
   */
  readonly onRight?: (round: R) => Promise<unknown> | void;
}

function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

/** Timers for the next round and the delayed replay/reveal, all cancelled when the game unmounts. */
function useFlowTimers() {
  const alive = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const replay = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // A pending advance must not fire after the game unmounts (e.g. "Back to the map").
  useEffect(() => {
    alive.current = true;
    // These refs hold timers, not page elements: the latest one is exactly what must be cancelled.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => { alive.current = false; clearTimeout(timer.current); clearTimeout(replay.current); };
  }, []);
  return { alive, timer, replay };
}

/** Per-round bookkeeping: whether the first try was reported, whether the round is settling, and misses so far. */
const freshTurn = () => ({ reported: false, settling: false, misses: 0 });

export function useRoundFlow<R extends { readonly itemId: string }>(props: GameProps<R>, opts: RoundFlowOptions<R> = {}) {
  const { rounds, audio, onAnswer, onDone } = props;
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>('idle');
  const [wrongPicks, setWrongPicks] = useState<ReadonlySet<string>>(new Set());
  const turn = useRef(freshTurn());
  const { alive, timer, replay } = useFlowTimers();
  const handlers = useLatest(opts);
  const round = rounds[index];

  useEffect(() => { if (rounds.length === 0) onDone(); }, [rounds.length, onDone]);

  const advance = useCallback(() => {
    turn.current = freshTurn();
    setWrongPicks(new Set()); setFeedback('idle');
    if (index + 1 >= rounds.length) onDone();
    else setIndex(index + 1);
  }, [index, rounds.length, onDone]);

  const reveal = useCallback((r: R) => {
    turn.current.settling = true;
    setFeedback('reveal');
    replay.current = setTimeout(() => void (async () => {
      try { await handlers.current.onReveal?.(r); } catch { /* a failed clip must not stall the game */ }
      if (alive.current) timer.current = setTimeout(advance, REVEAL_HOLD_MS);
    })(), WRONG_REPLAY_DELAY_MS);
  }, [advance, handlers, alive, timer, replay]);

  const submit = useCallback((correct: boolean, choice?: string) => {
    const t = turn.current;
    if (!round || t.settling) return;
    if (!t.reported) { onAnswer(round.itemId, correct); t.reported = true; }
    clearTimeout(replay.current);
    if (!correct) {
      t.misses += 1;
      if (choice !== undefined) setWrongPicks((prev) => new Set(prev).add(choice));
      audio.sfx('gentle');
      if (t.misses >= MAX_TRIES) { reveal(round); return; }
      setFeedback('again');
      replay.current = setTimeout(() => handlers.current.onWrong?.(round), WRONG_REPLAY_DELAY_MS);
      return;
    }
    t.settling = true;
    setFeedback('right'); audio.sfx('right');
    const saying = handlers.current.onRight?.(round);
    if (!saying) { timer.current = setTimeout(advance, NEXT_DELAY_MS); return; }
    void (async () => {
      try { await saying; } catch { /* a failed clip must not stall the game */ }
      if (alive.current) timer.current = setTimeout(advance, NEXT_DELAY_MS);
    })();
  }, [round, audio, onAnswer, advance, reveal, handlers, alive, timer, replay]);

  return { round, index, total: rounds.length, feedback, submit, wrongPicks };
}

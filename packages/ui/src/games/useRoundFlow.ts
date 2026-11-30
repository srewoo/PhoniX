import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameProps } from './types';

export type Feedback = 'idle' | 'right' | 'again';
export const NEXT_DELAY_MS = 700;
/** Gap between the gentle "try again" sound and the replayed prompt, so the two do not overlap. */
export const WRONG_REPLAY_DELAY_MS = 450;

export interface RoundFlowOptions<R> {
  /** Runs after the gentle feedback on a wrong answer, e.g. to replay the prompt (spec section 5). */
  readonly onWrong?: (round: R) => void;
}

export function useRoundFlow<R extends { readonly itemId: string }>(props: GameProps<R>, opts: RoundFlowOptions<R> = {}) {
  const { rounds, audio, onAnswer, onDone } = props;
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>('idle');
  const reported = useRef(false);
  const settling = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const replay = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onWrong = useRef(opts.onWrong);
  onWrong.current = opts.onWrong;
  const round = rounds[index];

  useEffect(() => { if (rounds.length === 0) onDone(); }, [rounds.length, onDone]);
  // A pending advance must not fire after the game unmounts (e.g. "Back to the map").
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(replay.current); }, []);

  const submit = useCallback((correct: boolean) => {
    if (!round || settling.current) return;
    if (!reported.current) { onAnswer(round.itemId, correct); reported.current = true; }
    clearTimeout(replay.current);
    if (!correct) {
      setFeedback('again');
      audio.sfx('gentle');
      replay.current = setTimeout(() => onWrong.current?.(round), WRONG_REPLAY_DELAY_MS);
      return;
    }
    settling.current = true;
    setFeedback('right');
    audio.sfx('right');
    timer.current = setTimeout(() => {
      reported.current = false;
      settling.current = false;
      setFeedback('idle');
      if (index + 1 >= rounds.length) onDone();
      else setIndex(index + 1);
    }, NEXT_DELAY_MS);
  }, [round, index, rounds.length, audio, onAnswer, onDone]);

  return { round, index, total: rounds.length, feedback, submit };
}

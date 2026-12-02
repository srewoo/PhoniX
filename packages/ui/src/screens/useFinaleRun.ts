import { useCallback, useEffect, useRef, useState } from 'react';
import type { AudioPort } from '../audio/types';
import { sayQuietly, soundKey } from '../games/reveal';
import { FINALE_HOLD_MS, FINALE_LOOK_MS, type FinaleRound } from './finaleRounds';

export type Phase = 'look' | 'ask' | 'done';

interface Run {
  readonly rounds: readonly FinaleRound[];
  readonly audio: AudioPort;
  /** Speak "Look at these sounds" and "Which sound is missing?" (Basic, Intermediate); Advanced reads them. */
  readonly spoken: boolean;
  readonly onDone: () => void;
}

/** Look for a few seconds (after "Look at these sounds"), then cover one sound and ask. */
function useLookThenAsk({ round, audio, spoken, setPhase, setPicked }: {
  readonly round: FinaleRound | undefined; readonly audio: AudioPort; readonly spoken: boolean;
  readonly setPhase: (p: Phase) => void; readonly setPicked: (id: string | null) => void;
}) {
  useEffect(() => {
    if (!round) return undefined;
    let live = true;
    let look: ReturnType<typeof setTimeout> | undefined;
    setPhase('look'); setPicked(null);
    void (async () => {
      if (spoken) await sayQuietly(audio, 'instruction.finale-look');
      if (!live) return;
      await new Promise<void>((resolve) => { look = setTimeout(resolve, FINALE_LOOK_MS); });
      if (!live) return;
      setPhase('ask');
      if (spoken) await sayQuietly(audio, 'instruction.finale-missing');
    })();
    return () => { live = false; clearTimeout(look); };
  }, [round, audio, spoken, setPhase, setPicked]);
}

/**
 * The finale's state machine: for each round, look, ask, then (after a pick) reveal, hold, and move on; `onDone` after the
 * last. Not scored. Timers stop on unmount, and an empty round list ends at once.
 */
export function useFinaleRun({ rounds, audio, spoken, onDone }: Run) {
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<Phase>('look');
  const [picked, setPicked] = useState<string | null>(null);
  const alive = useRef(true);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const round = rounds[at];

  useEffect(() => { alive.current = true; return () => { alive.current = false; clearTimeout(hold.current); }; }, []);
  useEffect(() => { if (rounds.length === 0) doneRef.current(); }, [rounds.length]);
  useLookThenAsk({ round, audio, spoken, setPhase, setPicked });

  const pick = useCallback(async (id: string) => {
    if (!round || phase !== 'ask') return;
    const missing = round.shown[round.hidden] as string;
    setPicked(id); setPhase('done');
    audio.sfx(id === missing ? 'right' : 'gentle');
    await sayQuietly(audio, soundKey(id)); // tapping a choice always plays its sound
    if (id !== missing && alive.current) await sayQuietly(audio, soundKey(missing));
    if (!alive.current) return;
    hold.current = setTimeout(() => {
      if (at + 1 >= rounds.length) doneRef.current(); else { setAt(at + 1); setPhase('look'); setPicked(null); }
    }, FINALE_HOLD_MS);
  }, [round, phase, audio, at, rounds.length]);

  return { at, phase, picked, round, pick };
}

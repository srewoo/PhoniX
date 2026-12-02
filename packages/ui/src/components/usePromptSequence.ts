import { useEffect, useRef } from 'react';
import type { AudioPort } from '../audio/types';

/** Pause between the first and second playing of a repeated prompt (sounds, then again, then the choices). */
export const PROMPT_GAP_MS = 700;

/** Resolves after `ms`, or at once when `cancel()` is called (so a pending pause never outlives its round). */
function pause(ms: number): { done: Promise<void>; cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let finish: () => void = () => undefined;
  const done = new Promise<void>((resolve) => { finish = resolve; timer = setTimeout(resolve, ms); });
  return { done, cancel: () => { clearTimeout(timer); finish(); } };
}

interface SequenceOptions {
  readonly audio: AudioPort;
  readonly instructionKey: string;
  /** Audio key(s) played after the instruction, and again whenever they change. */
  readonly prompt?: string | readonly string[];
  readonly intro?: string;
  /** Spoken instructions (Basic and Intermediate); Advanced reads them. */
  readonly autoInstruction: boolean;
  readonly repeatPrompt: boolean;
  readonly roundKey?: string;
  readonly onPrompted?: () => void;
}

/**
 * The spoken opening of a round: the intro once, the instruction once per game, then the prompt (twice with a pause when
 * `repeatPrompt`), then `onPrompted`. Anything a child taps meanwhile cuts it short without being talked over; a round
 * change or unmount ends it for good.
 */
export function usePromptSequence({ audio, instructionKey, prompt, intro, autoInstruction, repeatPrompt, roundKey, onPrompted }: SequenceOptions): void {
  const prompted = useRef(onPrompted);
  prompted.current = onPrompted;
  const spoken = useRef<string | null>(null);
  const introduced = useRef(false);
  // A stable string so a new array with the same keys does not replay the prompt.
  const promptKey = typeof prompt === 'string' ? prompt : prompt?.join('|');
  useEffect(() => {
    let live = true;
    let gap: ReturnType<typeof pause> | undefined;
    const keys = promptKey ? promptKey.split('|') : [];
    const playKeys = async (): Promise<boolean> => {
      for (const key of keys) if (!live || (await audio.play(key)) === 'interrupted') return false;
      return live;
    };
    const sequence = async () => {
      if (autoInstruction && intro && !introduced.current) {
        const result = await audio.play(intro);
        if (!live) return;
        introduced.current = true;
        if (result === 'interrupted') return;
      }
      if (autoInstruction && spoken.current !== instructionKey) {
        const result = await audio.play(instructionKey);
        if (!live) return;
        spoken.current = instructionKey;
        // The child tapped something during the instruction; do not talk over the sound they asked for.
        if (result === 'interrupted') return;
      }
      if (!(await playKeys()) || !repeatPrompt) return;
      gap = pause(PROMPT_GAP_MS);
      await gap.done;
      if (live) await playKeys();
    };
    const run = async () => {
      await sequence();
      if (live) prompted.current?.();
    };
    void run();
    return () => { live = false; gap?.cancel(); };
  }, [audio, instructionKey, promptKey, autoInstruction, intro, repeatPrompt, roundKey]);
}

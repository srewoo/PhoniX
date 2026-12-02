import { useCallback, useEffect, useRef, useState } from 'react';
import { wordAudioKey } from '@phonix/core';
import type { AudioPort } from '../audio/types';
import { soundKeys } from '../games/reveal';
import { claimChunkRun } from './chunkRuns';

/** Pause after a chunk's sounds, before the cover lifts off the next one. */
export const CHUNK_GAP_MS = 400;
/** Time for the cover to lift off (and for the child to look at the new letters) before their sounds play. */
export const CHUNK_REVEAL_MS = 350;

/**
 * "Read it in chunks": cover the end of the word, say the first chunk's sounds, lift the cover off the next chunk, say
 * its sounds, and so on; then the whole word. `shown` is how many chunks are uncovered (null: not running, whole word
 * visible). Starting again, starting another word's run, a tap on a sound button, leaving (unmount) or another sound
 * cutting in all end it quietly, also during the pauses between chunks (`stopChunkRun`).
 */
export function useChunkRead(audio: AudioPort, word: string, chunks: readonly (readonly string[])[]) {
  const [shown, setShown] = useState<number | null>(null);
  const run = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wake = useRef<(() => void) | undefined>(undefined);
  const release = useRef<(() => void) | undefined>(undefined);
  const cancel = useCallback(() => {
    run.current += 1;
    clearTimeout(timer.current);
    wake.current?.();
    release.current?.();
  }, []);
  useEffect(() => cancel, [cancel]);

  const start = useCallback(async () => {
    cancel();
    const mine = run.current;
    release.current = claimChunkRun(() => { cancel(); setShown(null); });
    const live = () => run.current === mine;
    const wait = (ms: number) => new Promise<void>((resolve) => { wake.current = resolve; timer.current = setTimeout(resolve, ms); });
    const say = async (keys: readonly string[]): Promise<boolean> => {
      for (const key of keys) if (!live() || (await audio.play(key)) === 'interrupted' || !live()) return false;
      return true;
    };
    setShown(1);
    for (const [i, chunk] of chunks.entries()) {
      if (i > 0) {
        await wait(CHUNK_GAP_MS);
        if (!live()) return;
        setShown(i + 1);
        await wait(CHUNK_REVEAL_MS);
        if (!live()) return;
      }
      if (!(await say(soundKeys(chunk)))) break;
      if (i === chunks.length - 1) await say([wordAudioKey(word)]);
    }
    if (live()) setShown(null);
  }, [audio, word, chunks, cancel]);

  return { shown, start: () => void start() };
}

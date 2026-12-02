import { useCallback, useEffect } from 'react';
import type { Level } from '@phonix/core';
import type { AudioPort } from '../audio/types';
import { sayQuietly } from '../games/reveal';
import { GrownUpStrip } from './GrownUpStrip';
import { useMarkWait } from './useMarkWait';

/** How long "Your turn" waits for a grown-up's tap before moving on by itself. */
export const SAY_IT_MS = 6000;
const MAX_TRIES = 5;

/**
 * "Your turn, say it!" after a word (grown-up is listening): the child says the word aloud (no microphone), a grown-up may tap
 * "Said it" or "Try again" (the word is said again). It never blocks: it always ends after SAY_IT_MS. Nothing is scored.
 * `run(key)` resolves when the turn is over; `turn` is the text and strip to render while it lasts.
 */
export function useSayIt(audio: AudioPort, level: Level, enabled: boolean) {
  const mark = useMarkWait();
  const { cancel } = mark;
  useEffect(() => cancel, [cancel]);
  const run = useCallback(async (wordKey: string): Promise<void> => {
    if (!enabled) return;
    if (level === 'basic') await sayQuietly(audio, 'instruction.say-it');
    for (let i = 0; i < MAX_TRIES; i++) {
      if ((await mark.wait(SAY_IT_MS)) !== 'again') return;
      await sayQuietly(audio, wordKey);
    }
  }, [audio, level, enabled, mark]);
  const turn = mark.waiting ? (
    <div className="sayit">
      <p className="sayit__prompt" role="status"><span aria-hidden="true">🗣️ </span>Your turn — say it!</p>
      <GrownUpStrip onSaid={() => mark.choose('said')} onTryAgain={() => mark.choose('again')} />
    </div>
  ) : null;
  return { run, turn };
}

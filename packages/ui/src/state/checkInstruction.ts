import type { PickRound } from '@phonix/core';

/**
 * The warm-up and check mix kinds of round, so each kind says what to do. Picture and spoken rounds always blend by ear (their
 * words carry graphemes), so they say "listen to the sounds"; meaning rounds reuse the meaning step's instruction.
 */
const KEY_BY_DISPLAY: Readonly<Record<PickRound['display'], string>> = {
  grapheme: 'instruction.check-sound',
  picture: 'instruction.check-picture',
  spoken: 'instruction.check-spoken',
  word: 'instruction.check-word',
  meaning: 'instruction.meaning',
};

export const checkInstructionKey = (round: PickRound): string => KEY_BY_DISPLAY[round.display];

/** Every instruction the warm-up and check can say, for preloading. */
export const CHECK_INSTRUCTION_KEYS: readonly string[] = [...new Set(Object.values(KEY_BY_DISPLAY))];

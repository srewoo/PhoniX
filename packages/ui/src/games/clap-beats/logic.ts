import { beatCount, type Unit } from '@phonix/core';
import type { GameContext } from '../types';

export interface BeatRound {
  readonly itemId: string;
  readonly word: string;
  readonly picture: string;
  /** How many beats the word has (1 to 3). */
  readonly beats: number;
}

export const BEATS_DEFAULT_ROUNDS = 6;
/** Most drum taps counted in a round: more are ignored, so a long drum roll cannot run on. */
export const MAX_TAPS = 6;
/** Taps closer together than this are one tap (a double tap or a bounce of the finger). */
export const TAP_DEBOUNCE_MS = 140;

/**
 * Rounds for Clap the beats: pictured words of 1, 2 and 3 beats (each count appears at least once from 3 rounds up, then the
 * counts cycle). A word's beats come from the stored syllables where the curriculum has them, else its explicit `beats`.
 */
export function buildBeatRounds(unit: Unit, ctx: GameContext): BeatRound[] {
  const pool = ctx.rng.shuffle(unit.words.filter((w) => w.picture && beatCount(w) !== undefined));
  const total = ctx.count ?? BEATS_DEFAULT_ROUNDS;
  const wanted = ctx.rng.shuffle(Array.from({ length: total }, (_, i) => [1, 2, 3, 2, 1, 3][i % 6] as number));
  const used = new Set<string>();
  const rounds: BeatRound[] = [];
  for (const beats of wanted) {
    const word = pool.find((w) => !used.has(w.text) && beatCount(w) === beats);
    if (!word) continue;
    used.add(word.text);
    rounds.push({ itemId: `l:beats:${word.text}`, word: word.text, picture: word.picture as string, beats });
  }
  return rounds;
}

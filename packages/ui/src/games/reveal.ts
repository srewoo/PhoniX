import { graphemeAudioKey, wordAudioKey } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import type { AudioPort } from '../audio/types';

export const REVEAL_INTRO = 'instruction.reveal';

/** Audio key of a grapheme's sound by id, or null for an unknown id. The one place ids become sound clips. */
export function soundKey(id: string): string | null {
  const g = GRAPHEMES.get(id);
  return g ? graphemeAudioKey(g) : null;
}

/** Audio keys of several graphemes in order; unknown ids are skipped. */
export function soundKeys(ids: readonly string[]): string[] {
  return ids.map(soundKey).filter((k): k is string => k !== null);
}

/** Plays each grapheme's sound in turn; stops early if a newer sound cut one off. */
export async function soundOut(audio: AudioPort, graphemeIds: readonly string[]): Promise<void> {
  for (const key of soundKeys(graphemeIds)) if ((await audio.play(key)) === 'interrupted') return;
}

export interface Answer {
  /** Grapheme ids to sound out ("s", "a", "t"). */
  readonly sounds?: readonly string[];
  /** The whole word, said last ("sat"). */
  readonly word?: string;
  /** Any other clip to end on (e.g. the full sentence). */
  readonly key?: string;
}

/** Second miss (spec section 5, review M1): show and say the right answer, sounding it out by grapheme. */
export async function sayAnswer(audio: AudioPort, answer: Answer): Promise<void> {
  if ((await audio.play(REVEAL_INTRO)) === 'interrupted') return;
  if (answer.sounds) await soundOut(audio, answer.sounds);
  if (answer.word) await audio.play(wordAudioKey(answer.word));
  if (answer.key) await audio.play(answer.key);
}

/** Says a phrase made of several clips ("not" + "fair"), stopping if a newer sound cuts in. */
export async function sayKeys(audio: AudioPort, keys: readonly string[]): Promise<void> {
  for (const key of keys) if ((await audio.play(key)) === 'interrupted') return;
}

/** Plays one clip (null: nothing); a failing audio device must never stall a game. */
export async function sayQuietly(audio: AudioPort, key: string | null): Promise<void> {
  if (key === null) return;
  try { await audio.play(key); } catch { /* keep going */ }
}

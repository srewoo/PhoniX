import { createRng } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';

/** The finale ("Which sound is missing?") needs at least this many drilled sounds, and shows this many in a row. */
export const FINALE_MIN = 4;
export const FINALE_SHOWN = 4;
export const FINALE_ROUNDS = 2;
/** How long the row stays up before one sound is covered. */
export const FINALE_LOOK_MS = 3000;
/** How long the revealed answer stays before the next round (or the end of the step). */
export const FINALE_HOLD_MS = 1500;

export interface FinaleRound {
  /** The graphemes in the row, in order. */
  readonly shown: readonly string[];
  /** Index in `shown` of the covered sound. */
  readonly hidden: number;
  /** Three choices: the covered sound and two other drilled sounds, shuffled. */
  readonly options: readonly string[];
}

const phonemeOf = (id: string) => GRAPHEMES.get(id)?.phoneme ?? id;
const lookOf = (id: string) => GRAPHEMES.get(id)?.display ?? id;

/** The sounds, keeping the first of any that look alike (th and voiced th both read "th"): a row never shows twins. */
function distinctLooks(sounds: readonly string[]): string[] {
  const seen = new Set<string>();
  return sounds.filter((id) => !seen.has(lookOf(id)) && !!seen.add(lookOf(id)));
}

/**
 * Two wrong choices for the covered sound: none sounds like it (c for k would be right by ear) or looks like it (th and
 * voiced th), and the two do not look alike either. Sounds not in the row come first (a real memory check).
 */
function wrongChoices(missing: string, unseen: readonly string[], others: readonly string[]): string[] {
  const wrong: string[] = [];
  for (const id of [...unseen, ...others]) {
    const clash = id === missing || phonemeOf(id) === phonemeOf(missing)
      || [missing, ...wrong].some((w) => lookOf(w) === lookOf(id));
    if (!clash) wrong.push(id);
    if (wrong.length === 2) break;
  }
  return wrong;
}

/**
 * Two rounds from the drilled sounds: a row of four, one covered, and three choices. The two wrong choices are drilled
 * sounds that were NOT in the row when there are any (a real memory check); with exactly four drilled sounds they are
 * two of the others in the row. Wrong choices never sound or look like the covered sound. The second round covers a
 * different sound from the first.
 */
export function buildFinaleRounds(drilled: readonly string[], seed: number): FinaleRound[] {
  const sounds = distinctLooks(drilled);
  if (sounds.length < FINALE_MIN) return [];
  const rng = createRng(seed + 7);
  const rounds: FinaleRound[] = [];
  let previous: string | null = null;
  for (let r = 0; r < FINALE_ROUNDS; r++) {
    const shown = rng.shuffle(sounds).slice(0, FINALE_SHOWN);
    const missing = rng.shuffle(shown.filter((id) => id !== previous))[0] as string;
    const unseen = rng.shuffle(sounds.filter((id) => !shown.includes(id)));
    const wrong = wrongChoices(missing, unseen, rng.shuffle(shown.filter((id) => id !== missing)));
    if (wrong.length < 2) return [];
    rounds.push({ shown, hidden: shown.indexOf(missing), options: rng.shuffle([missing, ...wrong]) });
    previous = missing;
  }
  return rounds;
}

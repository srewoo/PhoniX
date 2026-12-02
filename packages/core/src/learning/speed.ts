import type { GraphemeCatalog } from '../model/types';
import type { Rng } from '../util/rng';

/** The speed-sounds warm-up needs at least this many sounds to be worth doing. */
export const SPEED_MIN = 3;
/** ...and never shows more than this many, to stay under about 45 seconds. */
export const SPEED_MAX = 8;
/** When there are more than SPEED_MAX, this many of the most recent sounds are always kept; the rest is random older ones. */
export const SPEED_RECENT = 5;

export interface SpeedInput {
  /** Focus of the unit being played. Not drilled; empty (or only morphemes) means the unit has no letter sounds: no speed sounds. */
  readonly currentFocus: readonly string[];
  /** Focus of each completed unit, most recently completed first. */
  readonly completedFocus: readonly (readonly string[])[];
  readonly catalog: GraphemeCatalog;
  readonly rng: Rng;
}

/**
 * Sounds for the speed-sounds warm-up: a review of sounds already taught, so only the focus of completed units, newest first.
 * This unit's own focus is never drilled (the child has not met it yet); it only decides whether the unit is a letter-sound unit.
 * Only letter sounds count (morphemes such as "un" have no phoneme). One entry per phoneme (c, k and ck are one sound; th and voiced th are two), the newest spelling kept.
 * Over SPEED_MAX, the SPEED_RECENT newest stay and random older ones fill the rest. Fewer than SPEED_MIN gives [].
 */
export function pickSpeedSounds(input: SpeedInput): string[] {
  const { catalog } = input;
  const playable = (id: string) => {
    const g = catalog.get(id);
    return g !== undefined && g.kind !== 'morpheme' && g.phoneme !== null;
  };
  if (!input.currentFocus.some(playable)) return [];
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const id of input.completedFocus.flat()) {
    const g = catalog.get(id);
    if (!g || !playable(id)) continue;
    if (seen.has(g.phoneme as string)) continue; // c, k, ck are one sound: the newest spelling stands for all
    seen.add(g.phoneme as string);
    ordered.push(id);
  }
  if (ordered.length < SPEED_MIN) return [];
  if (ordered.length <= SPEED_MAX) return ordered;
  const head = ordered.slice(0, SPEED_RECENT);
  return [...head, ...input.rng.shuffle(ordered.slice(SPEED_RECENT)).slice(0, SPEED_MAX - SPEED_RECENT)];
}

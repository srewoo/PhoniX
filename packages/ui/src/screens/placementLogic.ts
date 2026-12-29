import { createRng, graphemePick, pictureWordPick, type Level, type PickRound, type ProfileProgress, type Rng } from '@phonix/core';
import { GRAPHEMES, WORLDS, picturesThrough, taughtGraphemesThrough, wordBankThrough } from '@phonix/content';

export const PLACEMENT_PROBES: readonly { readonly worldId: number; readonly graphemeId: string }[] = [
  { worldId: 1, graphemeId: 'm' }, { worldId: 2, graphemeId: 'x' }, { worldId: 3, graphemeId: 'sh' },
  { worldId: 4, graphemeId: 'a_e' }, { worldId: 5, graphemeId: 'ai' }, { worldId: 6, graphemeId: 'ph' },
  { worldId: 7, graphemeId: 'un' },
];
const SOUND_COUNT = PLACEMENT_PROBES.length;
/** Written words the child must read (blend) and match to a picture. The word is never spoken: that would give it away. */
const CVC_WORDS: readonly string[] = ['cat', 'dog', 'pig', 'hen', 'sun', 'bus'];
const MAGIC_E_WORDS: readonly string[] = ['cake', 'bike', 'kite', 'bone'];

export type PlacementRound =
  | { readonly kind: 'sound'; readonly round: PickRound }
  | { readonly kind: 'decode'; readonly round: PickRound; readonly word: string };

function decodeRound(words: readonly string[], unitId: string, rng: Rng): PlacementRound {
  const bank = wordBankThrough(unitId);
  const pictures = picturesThrough(unitId);
  for (const text of rng.shuffle([...words])) {
    const word = bank.get(text);
    const round = word ? pictureWordPick(word, [...pictures.keys()], pictures, rng, 3) : null;
    if (round) return { kind: 'decode', round, word: text };
  }
  throw new Error(`No pictured word to read for placement (${words.join(', ')})`);
}

/** Seven sound items (one per world 1-7), then the CVC and magic-e reading items (asked only if the sounds reach world 4+). */
export function placementRounds(seed: number): PlacementRound[] {
  const rng = createRng(seed);
  const pool = taughtGraphemesThrough('w7-u03');
  const sounds = PLACEMENT_PROBES.map((p): PlacementRound => ({ kind: 'sound', round: graphemePick(p.graphemeId, GRAPHEMES, pool, rng, 3) }));
  return [...sounds, decodeRound(CVC_WORDS, 'w2-u08', rng), decodeRound(MAGIC_E_WORDS, 'w4-u07', rng)];
}

/** How many answers belong to the sound phase: it ends after the second miss or after the seventh item. */
export function soundAnswerCount(results: readonly boolean[]): number {
  let misses = 0;
  for (let i = 0; i < Math.min(results.length, SOUND_COUNT); i++) {
    if (!results[i] && ++misses >= 2) return i + 1;
  }
  return Math.min(results.length, SOUND_COUNT);
}

const soundPhaseDone = (results: readonly boolean[]): boolean => {
  const n = soundAnswerCount(results);
  return n >= SOUND_COUNT || results.slice(0, n).filter((r) => !r).length >= 2;
};

/** The decoding items are only worth asking if the child's sounds got as far as world 4 (no miss in worlds 1-3). */
const reachedWorld4 = (results: readonly boolean[]): boolean => results.slice(0, 3).every((r) => r) && results.length >= 3;

/** Index in `placementRounds` of the next item to ask, or null when the check is over. */
export function nextRoundIndex(results: readonly boolean[]): number | null {
  if (!soundPhaseDone(results)) return results.length;
  const decoded = results.length - soundAnswerCount(results);
  if (!reachedWorld4(results) || decoded >= 2) return null;
  return SOUND_COUNT + decoded;
}

/** Sound items decide the level (the world of the first miss); the reading items then cap it. */
function soundLevel(sounds: readonly boolean[]): Level {
  const firstMiss = sounds.indexOf(false);
  if (firstMiss === -1) return 'advanced';
  const world = PLACEMENT_PROBES[firstMiss]?.worldId ?? 1;
  if (world <= 3) return 'basic';
  return world <= 6 ? 'intermediate' : 'advanced';
}

/**
 * Counting stops at the second miss; the world of the first miss decides the level from the sounds. Then reading caps it:
 * Intermediate needs the CVC word right, Advanced needs the magic-e word right as well. A reading item not answered counts as not right.
 */
export function suggestLevel(results: readonly boolean[]): Level {
  const split = soundAnswerCount(results);
  const level = soundLevel(results.slice(0, split));
  const [cvc, magicE] = results.slice(split);
  if (level === 'basic' || cvc !== true) return 'basic';
  return level === 'advanced' && magicE !== true ? 'intermediate' : level;
}

/**
 * Lessons of a world to play before its storybook opens, where that is not all of them. These worlds grew after their books were
 * written; the books use only the earlier lessons' words, so a child who already earned one keeps it.
 */
const STORY_OPENS_AFTER: Readonly<Record<number, number>> = { 3: 9, 4: 7, 6: 10, 7: 10 };

/** True when the child has played every lesson a world's storybook is built from. */
export function storyOpen(worldId: number, progress: Pick<ProfileProgress, 'unitResults'>): boolean {
  const units = WORLDS.find((w) => w.id === worldId)?.units;
  return units?.slice(0, STORY_OPENS_AFTER[worldId]).every((u) => progress.unitResults[u.id]) ?? false;
}

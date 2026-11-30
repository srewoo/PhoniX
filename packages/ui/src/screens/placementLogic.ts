import { createRng, graphemePick, type Level, type PickRound, type ProfileProgress } from '@phonix/core';
import { GRAPHEMES, WORLDS, taughtGraphemesThrough } from '@phonix/content';

export const PLACEMENT_PROBES: readonly { readonly worldId: number; readonly graphemeId: string }[] = [
  { worldId: 1, graphemeId: 'm' }, { worldId: 2, graphemeId: 'x' }, { worldId: 3, graphemeId: 'sh' },
  { worldId: 4, graphemeId: 'a_e' }, { worldId: 5, graphemeId: 'ai' }, { worldId: 6, graphemeId: 'ph' },
  { worldId: 7, graphemeId: 'un' },
];

export function placementRounds(seed: number): PickRound[] {
  const rng = createRng(seed);
  const pool = taughtGraphemesThrough('w7-u03');
  return PLACEMENT_PROBES.map((p) => graphemePick(p.graphemeId, GRAPHEMES, pool, rng, 3));
}

/** Counting stops at the second miss; the world of the first miss decides the level. */
export function suggestLevel(results: readonly boolean[]): Level {
  const firstMiss = results.indexOf(false);
  if (firstMiss === -1) return 'advanced';
  const world = PLACEMENT_PROBES[firstMiss]?.worldId ?? 1;
  if (world <= 3) return 'basic';
  if (world <= 6) return 'intermediate';
  return 'advanced';
}

export const worldComplete = (worldId: number, progress: Pick<ProfileProgress, 'unitResults'>): boolean =>
  WORLDS.find((w) => w.id === worldId)?.units.every((u) => progress.unitResults[u.id]) ?? false;

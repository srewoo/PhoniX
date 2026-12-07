import type { ProfileProgress } from './schema';

/** The list never grows past this many sounds (the oldest drop off), so a long-lived profile stays small. */
export const PRACTISE_MAX = 40;

export interface PractiseEntry {
  readonly graphemeId: string;
  readonly count: number;
  readonly lastAt: number;
}

/** Records one "try again" for a sound. Local only: not scored, no effect on stars or spaced repetition. */
export function notePractise(progress: ProfileProgress, graphemeId: string, at: number): ProfileProgress {
  const current = progress.practise ?? {};
  const merged = { ...current, [graphemeId]: { count: (current[graphemeId]?.count ?? 0) + 1, lastAt: at } };
  const kept = Object.entries(merged).sort((a, b) => b[1].lastAt - a[1].lastAt).slice(0, PRACTISE_MAX);
  return { ...progress, practise: Object.fromEntries(kept) };
}

/** Sounds to practise, most recently asked-for first. */
export function practiseList(progress: ProfileProgress): PractiseEntry[] {
  return Object.entries(progress.practise ?? {})
    .map(([graphemeId, v]) => ({ graphemeId, count: v.count, lastAt: v.lastAt }))
    .sort((a, b) => b.lastAt - a.lastAt || a.graphemeId.localeCompare(b.graphemeId));
}

export function clearPractise(progress: ProfileProgress): ProfileProgress {
  const { practise: _drop, ...rest } = progress;
  return rest;
}

/** The spoken-words record keeps the most recent words only, so a long-lived profile stays small. */
export const SPOKEN_MAX = 200;

/** One try at reading `word` aloud to the on-device microphone check: counts only, never audio. */
export function noteSpoken(progress: ProfileProgress, word: string, heard: boolean, at: number): ProfileProgress {
  const prev = progress.spoken?.[word];
  const merged = { ...progress.spoken, [word]: { tries: (prev?.tries ?? 0) + 1, heard: (prev?.heard ?? 0) + (heard ? 1 : 0), lastAt: at } };
  const kept = Object.entries(merged).sort((a, b) => b[1].lastAt - a[1].lastAt).slice(0, SPOKEN_MAX);
  return { ...progress, spoken: Object.fromEntries(kept) };
}

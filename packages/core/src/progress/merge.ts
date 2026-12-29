import { PRACTISE_MAX, SPOKEN_MAX } from './practise';
import type { Profile, ProfileProgress } from './schema';

type Results = ProfileProgress['unitResults'];
type UnitResult = Results[string];

const union = <T extends string>(a: readonly T[], b: readonly T[]): T[] => [...new Set([...a, ...b])];
const earlier = (a: string | null, b: string | null): string | null => (a === null ? b : b === null ? a : a < b ? a : b);
const later = (a: string | null, b: string | null): string | null => (a === null ? b : b === null ? a : a > b ? a : b);

/** Joins two records key by key; `both` decides when the key is in each. */
function joinRecords<T>(a: Readonly<Record<string, T>>, b: Readonly<Record<string, T>>, both: (x: T, y: T) => T): Record<string, T> {
  const out: Record<string, T> = { ...a };
  for (const [key, value] of Object.entries(b)) {
    const mine = out[key];
    out[key] = mine === undefined ? value : both(mine, value);
  }
  return out;
}

function mergeResult(a: UnitResult, b: UnitResult): UnitResult {
  const newest = b.attempts > a.attempts ? b : a;
  const lastScore = newest.lastScore ?? a.lastScore ?? b.lastScore;
  return {
    bestStars: a.bestStars > b.bestStars ? a.bestStars : b.bestStars,
    attempts: Math.max(a.attempts, b.attempts),
    masteredOn: earlier(a.masteredOn, b.masteredOn),
    ...(lastScore ? { lastScore } : {}),
  };
}

const newestFirst = <T extends { readonly lastAt: number }>(record: Record<string, T>, max: number): Record<string, T> =>
  Object.fromEntries(Object.entries(record).sort((a, b) => b[1].lastAt - a[1].lastAt).slice(0, max));

const mostRecent = <T extends { readonly lastAt: number }>(a: T, b: T): T => (b.lastAt > a.lastAt ? b : a);

/**
 * One explorer's progress from two devices. Nothing earned on either is lost, and counts take the higher value instead of adding up,
 * so combining the same backup twice changes nothing. `mine` is this device: it keeps its own owl outfit.
 */
export function mergeProgress(mine: ProfileProgress, theirs: ProfileProgress): ProfileProgress {
  const practise = joinRecords(mine.practise ?? {}, theirs.practise ?? {}, mostRecent);
  const spoken = joinRecords(mine.spoken ?? {}, theirs.spoken ?? {}, mostRecent);
  return {
    ...mine,
    unitResults: joinRecords(mine.unitResults, theirs.unitResults, mergeResult),
    // The later due date belongs to the more recent review.
    srs: joinRecords(mine.srs, theirs.srs, (a, b) => (b.dueOn > a.dueOn ? b : a)),
    playDays: union(mine.playDays, theirs.playDays).sort(),
    lessonsByDay: joinRecords(mine.lessonsByDay, theirs.lessonsByDay, Math.max),
    minutesByDay: joinRecords(mine.minutesByDay, theirs.minutesByDay, Math.max),
    stickers: union(mine.stickers, theirs.stickers),
    owlItems: union(mine.owlItems, theirs.owlItems),
    badges: union(mine.badges, theirs.badges),
    wordsRead: Math.max(mine.wordsRead, theirs.wordsRead),
    gamesPlayed: union(mine.gamesPlayed, theirs.gamesPlayed),
    memoryPlayedOn: later(mine.memoryPlayedOn, theirs.memoryPlayedOn),
    ...(Object.keys(practise).length > 0 ? { practise: newestFirst(practise, PRACTISE_MAX) } : {}),
    ...(Object.keys(spoken).length > 0 ? { spoken: newestFirst(spoken, SPOKEN_MAX) } : {}),
  };
}

/**
 * This device's explorers, then the ones only in the backup. Matched by id, never by name: two children called Sam must not be
 * joined, because that could not be undone.
 */
export function mergeProfiles(mine: readonly Profile[], theirs: readonly Profile[]): Profile[] {
  const ids = new Set(mine.map((p) => p.id));
  return [...mine, ...theirs.filter((p) => !ids.has(p.id))];
}

import { CORE_GAME_IDS, type GameId } from '../model/games';
import { garden } from '../learning/streak';
import { earnedBadges, starsFor, unlockedOwlItems } from '../learning/rewards';
import { INTERVAL_DAYS, review, type SrsItem } from '../learning/srs';
import { addDays } from '../util/dates';
import type { ProfileProgress } from './schema';

export interface LessonOutcome {
  readonly unitId: string;
  readonly worldId: number;
  readonly correct: number;
  readonly total: number;
  readonly answers: readonly { readonly itemId: string; readonly correct: boolean }[];
  readonly games: readonly GameId[];
  readonly minutes: number;
  /** Items met in the lesson (every focus sound, heart words) that enter review even if no round asked them. */
  readonly seedItemIds?: readonly string[];
  /** A redo of just the check: it updates stars and review, but is not another lesson towards the daily goal. */
  readonly checkOnly?: boolean;
}

export interface ApplyResult {
  readonly progress: ProfileProgress;
  readonly stars: 1 | 2 | 3;
  readonly newSticker: boolean;
  readonly newOwlItems: readonly string[];
  readonly newBadges: readonly string[];
}

/** Sounds (g:), real words (w:) and heart words (h:) are reviewed; nonsense words and sentences are not. */
const REVIEWED = /^[gwh]:/;

function reviewAnswers(srs: ProfileProgress['srs'], outcome: LessonOutcome, today: string) {
  const next: Record<string, SrsItem> = { ...srs };
  const seen = new Set<string>();
  for (const { itemId, correct } of outcome.answers) {
    if (!REVIEWED.test(itemId) || seen.has(itemId)) continue; // first attempt per item only
    seen.add(itemId);
    next[itemId] = review(next[itemId], itemId, correct, today);
  }
  for (const itemId of outcome.seedItemIds ?? []) {
    if (REVIEWED.test(itemId) && !next[itemId]) next[itemId] = { itemId, box: 1, dueOn: addDays(today, INTERVAL_DAYS[0]) };
  }
  return next;
}

const totalStars = (results: ProfileProgress['unitResults']) =>
  Object.values(results).reduce((sum, r) => sum + r.bestStars, 0);

function worldsCompleted(results: ProfileProgress['unitResults'], counts: Readonly<Record<number, number>>): number {
  return Object.entries(counts).filter(([worldId, count]) =>
    Object.keys(results).filter((id) => id.startsWith(`w${worldId}-`)).length >= count).length;
}

export function applyLessonResult(
  progress: ProfileProgress, outcome: LessonOutcome, today: string, worldUnitCounts: Readonly<Record<number, number>>,
): ApplyResult {
  const stars = starsFor(outcome.correct, outcome.total);
  const prev = progress.unitResults[outcome.unitId];
  const mastered = outcome.total > 0 && outcome.correct / outcome.total >= 0.8;
  const unitResults = {
    ...progress.unitResults,
    [outcome.unitId]: {
      bestStars: Math.max(prev?.bestStars ?? 1, stars) as 1 | 2 | 3,
      attempts: (prev?.attempts ?? 0) + 1,
      masteredOn: prev?.masteredOn ?? (mastered ? today : null),
      ...(outcome.total > 0 ? { lastScore: { correct: outcome.correct, total: outcome.total } } : prev?.lastScore ? { lastScore: prev.lastScore } : {}),
    },
  };
  const newSticker = !progress.stickers.includes(outcome.unitId);
  const playDays = progress.playDays.includes(today) ? progress.playDays : [...progress.playDays, today];
  const gamesPlayed = [...new Set([...progress.gamesPlayed, ...outcome.games])];
  const correctWords = new Set(outcome.answers.filter((a) => a.itemId.startsWith('w:') && a.correct).map((a) => a.itemId));
  const wordsRead = progress.wordsRead + correctWords.size;
  const owlItems = unlockedOwlItems(totalStars(unitResults));
  const badges = earnedBadges({
    worldsCompleted: worldsCompleted(unitResults, worldUnitCounts),
    bestRun: garden(playDays, today).run,
    wordsRead, gamesPlayed: gamesPlayed.filter((g) => CORE_GAME_IDS.includes(g)).length, totalGames: CORE_GAME_IDS.length,
  });
  const next: ProfileProgress = {
    ...progress, unitResults, playDays, gamesPlayed, wordsRead, owlItems,
    badges: [...new Set([...progress.badges, ...badges])],
    srs: reviewAnswers(progress.srs, outcome, today),
    stickers: newSticker ? [...progress.stickers, outcome.unitId] : progress.stickers,
    lessonsByDay: { ...progress.lessonsByDay, [today]: (progress.lessonsByDay[today] ?? 0) + (outcome.checkOnly ? 0 : 1) },
    minutesByDay: { ...progress.minutesByDay, [today]: (progress.minutesByDay[today] ?? 0) + outcome.minutes },
  };
  return {
    progress: next, stars, newSticker,
    newOwlItems: owlItems.filter((id) => !progress.owlItems.includes(id)),
    newBadges: next.badges.filter((id) => !progress.badges.includes(id)),
  };
}

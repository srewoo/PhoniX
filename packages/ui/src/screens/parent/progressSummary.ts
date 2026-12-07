import { addDays } from '@phonix/core';
import type { ProfileProgress, World } from '@phonix/core';
import { WORLDS } from '@phonix/content';

export interface UnitRow {
  readonly id: string;
  readonly title: string;
  readonly bestStars: 1 | 2 | 3;
  /** Latest check score; null for saves made before it was kept. */
  readonly lastScore: { readonly correct: number; readonly total: number } | null;
  readonly attempts: number;
  readonly masteredOn: string | null;
}

export interface WorldSummary {
  readonly id: number;
  readonly title: string;
  readonly total: number;
  readonly mastered: number;
  readonly rows: readonly UnitRow[];
}

export interface SpokenSummary {
  readonly tried: number;
  readonly heard: number;
  /** Words tried at least twice and heard less than half the time. */
  readonly tricky: readonly string[];
}

export interface ProgressSummary {
  readonly worlds: readonly WorldSummary[];
  readonly unitsMastered: number;
  readonly soundsSecure: readonly string[];
  readonly soundsToRevisit: readonly string[];
  readonly wordsToRevisit: readonly string[];
  readonly spoken: SpokenSummary | null;
  readonly minutes7: number;
  readonly minutes28: number;
  readonly firstDay: string | null;
}

/** Leitner box at which a sound counts as secure; boxes 1 and 2 are "to revisit". */
export const SECURE_BOX = 3;
export const REVISIT_BOX = 2;
const TRICKY_MAX = 8;

const idsWhere = (progress: ProfileProgress, prefixes: readonly string[], keep: (box: number) => boolean): string[] =>
  Object.values(progress.srs)
    .filter((i) => keep(i.box) && prefixes.some((p) => i.itemId.startsWith(p)))
    .map((i) => i.itemId.slice(2));

function worldSummary(world: World, progress: ProfileProgress): WorldSummary {
  const rows = world.units.flatMap((u): UnitRow[] => {
    const r = progress.unitResults[u.id];
    return r ? [{ id: u.id, title: u.title, bestStars: r.bestStars, lastScore: r.lastScore ?? null, attempts: r.attempts, masteredOn: r.masteredOn }] : [];
  });
  return { id: world.id, title: world.title, total: world.units.length, mastered: rows.filter((r) => r.masteredOn).length, rows };
}

export function spokenSummary(progress: ProfileProgress): SpokenSummary | null {
  const entries = Object.entries(progress.spoken ?? {});
  if (entries.length === 0) return null;
  const tricky = entries.filter(([, s]) => s.tries >= 2 && s.heard / s.tries < 0.5)
    .sort((a, b) => b[1].tries - a[1].tries || a[0].localeCompare(b[0])).slice(0, TRICKY_MAX).map(([w]) => w);
  return { tried: entries.length, heard: entries.filter(([, s]) => s.heard > 0).length, tricky };
}

/** Minutes played in the `days` days up to and including `today`. */
export const minutesInLast = (progress: ProfileProgress, today: string, days: number): number =>
  Array.from({ length: days }, (_, i) => progress.minutesByDay[addDays(today, -i)] ?? 0).reduce((a, b) => a + b, 0);

export function summarise(progress: ProfileProgress, today: string): ProgressSummary {
  const worlds = WORLDS.map((w) => worldSummary(w, progress)).filter((w) => w.rows.length > 0);
  return {
    worlds,
    unitsMastered: worlds.reduce((sum, w) => sum + w.mastered, 0),
    soundsSecure: idsWhere(progress, ['g:'], (b) => b >= SECURE_BOX),
    soundsToRevisit: idsWhere(progress, ['g:'], (b) => b <= REVISIT_BOX),
    wordsToRevisit: idsWhere(progress, ['w:', 'h:'], (b) => b <= REVISIT_BOX),
    spoken: spokenSummary(progress),
    minutes7: Math.round(minutesInLast(progress, today, 7)),
    minutes28: Math.round(minutesInLast(progress, today, 28)),
    firstDay: [...progress.playDays].sort()[0] ?? null,
  };
}

export const scoreText = (s: UnitRow['lastScore']): string => (s ? `${s.correct} of ${s.total}` : 'not recorded');

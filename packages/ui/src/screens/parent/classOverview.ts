import { LISTENING_WORLD_ID, plainText } from '@phonix/core';
import { findUnit, worldsForLevel } from '@phonix/content';
import { lettersGated, nodeStates, unitToPlay } from '../mapLogic';
import { summarise } from './progressSummary';
import { explorerName, type ExplorerRow } from './useExplorerRows';

export interface ClassRow {
  readonly id: string;
  readonly name: string;
  readonly level: string;
  /** The lesson the map offers now, or null when this level is finished. */
  readonly nextUnit: string | null;
  readonly assigned: string | null;
  readonly mastered: number;
  readonly toRevisit: readonly string[];
  readonly minutes7: number;
  readonly lastPlayed: string | null;
}

/** "Magic e: a" for a unit id, as plain text; null for a lesson this version does not have. */
export function unitTitle(unitId: string | undefined): string | null {
  const ref = unitId === undefined ? undefined : findUnit(unitId);
  return ref ? plainText(ref.unit.title) : null;
}

/** One line per explorer for a grown-up looking after several children. */
export function classRow({ profile, progress }: ExplorerRow, today: string): ClassRow {
  const summary = summarise(progress, today);
  const worlds = worldsForLevel(profile.level);
  const listening = (worlds.find((w) => w.id === LISTENING_WORLD_ID)?.units ?? []).map((u) => u.id);
  const gated = lettersGated(profile, progress, listening);
  const states = nodeStates(worlds, progress.unitResults, gated);
  return {
    id: profile.id, name: explorerName(profile), level: profile.level,
    nextUnit: unitTitle(unitToPlay(states, gated) ?? undefined), assigned: unitTitle(profile.assignedUnit),
    mastered: summary.unitsMastered, toRevisit: summary.soundsToRevisit.map((id) => plainText(id.replace(/-.*/, ''))),
    minutes7: summary.minutes7, lastPlayed: [...progress.playDays].sort().at(-1) ?? null,
  };
}

const HEADINGS = ['Explorer', 'Level', 'Next lesson', 'Lesson you picked', 'Lessons mastered', 'Sounds to revisit', 'Minutes in the last 7 days', 'Last played'] as const;

/** Quotes a cell; a leading = + - @ is made plain text, because a spreadsheet would run it as a formula (names are typed by people). */
function cell(value: string | number): string {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function classCsv(rows: readonly ClassRow[]): string {
  const lines = rows.map((r) => [r.name, r.level, r.nextUnit ?? '', r.assigned ?? '', r.mastered, r.toRevisit.join(' '), r.minutes7, r.lastPlayed ?? '']);
  return [HEADINGS, ...lines].map((line) => line.map(cell).join(',')).join('\r\n');
}

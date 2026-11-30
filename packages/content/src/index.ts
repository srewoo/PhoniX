import { WORLD_UNIT_COUNTS, WorldSchema, type Level, type Unit, type World } from '@phonix/core';
import w1 from './worlds/w1-meadow.json';
import w2 from './worlds/w2-brook.json';
import w3 from './worlds/w3-dunes.json';
import w4 from './worlds/w4-magic-e.json';
import w5 from './worlds/w5-forest.json';
import w6 from './worlds/w6-city.json';
import w7 from './worlds/w7-castle.json';
import w8 from './worlds/w8-skyline.json';

export { PHONEMES, PHONEME_BY_ID } from './phonemes';
export { GRAPHEMES } from './graphemes';
export { INSTRUCTIONS, PRAISE } from './instructions';

export interface UnitRef {
  readonly world: World;
  readonly unit: Unit;
}

const RAW: readonly unknown[] = [w1, w2, w3, w4, w5, w6, w7, w8];

/** Parsed at module load: invalid JSON fails loudly at startup and in tests. */
export const WORLDS: readonly World[] = RAW.map((raw) => WorldSchema.parse(raw));

const UNITS: readonly UnitRef[] = WORLDS.flatMap((world) => world.units.map((unit) => ({ world, unit })));

export const allUnits = (): readonly UnitRef[] => UNITS;
export const findUnit = (unitId: string): UnitRef | undefined => UNITS.find((r) => r.unit.id === unitId);
export const worldsForLevel = (level: Level): readonly World[] => WORLDS.filter((w) => w.level === level);

export function knownWordsBefore(unitId: string): readonly string[] {
  const index = UNITS.findIndex((r) => r.unit.id === unitId);
  if (index < 0) throw new Error(`Unknown unit ${unitId}`);
  return UNITS.slice(0, index).flatMap((r) => r.unit.words.map((w) => w.text));
}

export function taughtGraphemesThrough(unitId: string): readonly string[] {
  const index = UNITS.findIndex((r) => r.unit.id === unitId);
  if (index < 0) throw new Error(`Unknown unit ${unitId}`);
  return [...new Set(UNITS.slice(0, index + 1).flatMap((r) => r.unit.focus))];
}

export const WORLD_UNIT_COUNT_BY_ID: Readonly<Record<number, number>> =
  Object.fromEntries(WORLD_UNIT_COUNTS.map((count, i) => [i + 1, count]));

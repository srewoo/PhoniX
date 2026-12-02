import { WORLD_UNIT_COUNTS, WorldSchema, type Level, type Unit, type Word, type World } from '@phonix/core';
import { chunkGraphemeIds } from './chunks';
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
export { chunkGraphemeIds, CHUNK_MIN_GRAPHEMES } from './chunks';
export { PICTURE_ALTERNATIVES, pictureAlternatives } from './pictureNames';
export { SOUND_TIPS, tipKey, tipsForFocus, type SoundTip } from './tips';
export { RULE_STORIES, storyForUnit, storyKey, type RuleStory, type StoryDemo } from './stories';
export { HEART_WORDS, heartShown, type HeartWord } from './heartWords';
export { SENTENCE_POS } from './sentencePos';
export { AFFIX_MEANINGS } from './affixMeanings';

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

/** Units from the first through `unitId` (inclusive), in teaching order. */
function unitsThrough(unitId: string): readonly Unit[] {
  const index = UNITS.findIndex((r) => r.unit.id === unitId);
  if (index < 0) throw new Error(`Unknown unit ${unitId}`);
  return UNITS.slice(0, index + 1).map((r) => r.unit);
}

const wordsOf = (u: Unit): readonly Word[] => [...u.words, ...(u.uk?.words ?? [])];

/** Picture per word for this unit and every earlier one: Basic picture options can draw on all of them. */
export function picturesThrough(unitId: string): ReadonlyMap<string, string> {
  const map = new Map<string, string>();
  for (const u of unitsThrough(unitId)) for (const w of wordsOf(u)) if (w.picture) map.set(w.text, w.picture);
  return map;
}

/** Every word taught through a unit, so due word items from earlier units can come back in the warm-up. */
export function wordBankThrough(unitId: string): ReadonlyMap<string, Word> {
  const map = new Map<string, Word>();
  for (const u of unitsThrough(unitId)) for (const w of wordsOf(u)) if (!map.has(w.text)) map.set(w.text, w);
  return map;
}

/** Every pictured word in the curriculum (US spellings and words only, first listing wins). */
export function pictureBank(): ReadonlyMap<string, Word> {
  const map = new Map<string, Word>();
  for (const { unit } of UNITS) for (const w of wordsOf(unit)) if (w.picture && !map.has(w.text)) map.set(w.text, w);
  return map;
}

export const heartWordsThrough = (unitId: string): readonly string[] =>
  [...new Set(unitsThrough(unitId).flatMap((u) => u.heartWords))];

export const WORLD_UNIT_COUNT_BY_ID: Readonly<Record<number, number>> =
  Object.fromEntries(WORLD_UNIT_COUNTS.map((count, i) => [i + 1, count]));

let GRAPHEMES_BY_WORD: ReadonlyMap<string, readonly string[]> | undefined;

/**
 * Grapheme ids of a word taught anywhere in the curriculum (real, nonsense or UK spelling), so a word shown as plain
 * text can still get sound buttons. The first unit to teach a word decides; the content test checks that none disagree.
 */
export function wordGraphemes(text: string): readonly string[] | undefined {
  if (!GRAPHEMES_BY_WORD) {
    const map = new Map<string, readonly string[]>();
    for (const { unit } of UNITS) {
      for (const w of [...unit.words, ...unit.nonsense, ...(unit.uk?.words ?? [])]) if (!map.has(w.text)) map.set(w.text, w.graphemes);
    }
    GRAPHEMES_BY_WORD = map;
  }
  return GRAPHEMES_BY_WORD.get(text);
}

let SYLLABLES_BY_WORD: ReadonlyMap<string, readonly string[]> | undefined;

/** Stored syllable (or compound-part) split of a word, from the curriculum data. */
export function wordSyllables(text: string): readonly string[] | undefined {
  if (!SYLLABLES_BY_WORD) {
    const map = new Map<string, readonly string[]>();
    for (const { unit } of UNITS) for (const w of unit.words) if (w.syllables && !map.has(w.text)) map.set(w.text, w.syllables);
    SYLLABLES_BY_WORD = map;
  }
  return SYLLABLES_BY_WORD.get(text);
}

/** The chunks (grapheme ids) to read a taught word in, or undefined when it should not be chunked. */
export function wordChunks(text: string, graphemes: readonly string[] | undefined = wordGraphemes(text)): readonly (readonly string[])[] | undefined {
  return graphemes ? chunkGraphemeIds(graphemes, wordSyllables(text)) : undefined;
}

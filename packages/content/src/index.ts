import { LISTENING_UNIT_COUNT, LISTENING_WORLD_ID, WORLD_UNIT_COUNTS, WorldSchema, type Level, type Unit, type Word, type World } from '@phonix/core';
import { chunkGraphemeIds } from './chunks';
import { GRAPHEMES } from './graphemes';
import { PHONEMES } from './phonemes';
import { INSTRUCTIONS, PRAISE } from './instructions';
import { HEART_WORDS } from './heartWords';
import { SOUND_TIPS } from './tips';
import { RULE_STORIES } from './stories';
import { registerPack } from './pack';
import w0 from './worlds/w0-listening-land.json';
import w1 from './worlds/w1-meadow.json';
import w2 from './worlds/w2-brook.json';
import w3 from './worlds/w3-dunes.json';
import w4 from './worlds/w4-magic-e.json';
import w5 from './worlds/w5-forest.json';
import w6 from './worlds/w6-city.json';
import w7 from './worlds/w7-castle.json';
import w8 from './worlds/w8-skyline.json';
import w9 from './worlds/w9-peaks.json';

export { PHONEMES, PHONEME_BY_ID } from './phonemes';
export { GRAPHEMES } from './graphemes';
export { INSTRUCTIONS, PRAISE } from './instructions';
export { contentFor, registerPack, type ContentPack } from './pack';
export { chunkGraphemeIds, CHUNK_MIN_GRAPHEMES } from './chunks';
export { pictureSlug, pictureSrc } from './pictures';
export { PICTURE_ALTERNATIVES, pictureAlternatives } from './pictureNames';
export { SOUND_TIPS, tipKey, tipsForFocus, type SoundTip } from './tips';
export { RULE_STORIES, storyForUnit, storyKey, type RuleStory, type StoryDemo } from './stories';
export { HEART_WORDS, heartShown, type HeartWord } from './heartWords';
export { SENTENCE_POS } from './sentencePos';
export { AFFIX_MEANINGS } from './affixMeanings';
export { LETTER_STROKES, strokesFor, type LetterGlyph, type LetterStroke, type Point } from './letterStrokes';

export interface UnitRef {
  readonly world: World;
  readonly unit: Unit;
}

const RAW: readonly unknown[] = [w0, w1, w2, w3, w4, w5, w6, w7, w8, w9];

/** Parsed at module load: invalid JSON fails loudly at startup and in tests. */
export const WORLDS: readonly World[] = RAW.map((raw) => WorldSchema.parse(raw));

/** The English pack: the named exports above stay the English content so existing callers do not change. */
registerPack({ language: 'en', worlds: WORLDS, graphemes: GRAPHEMES, phonemes: PHONEMES, instructions: INSTRUCTIONS, praise: PRAISE,
  heartWords: HEART_WORDS, soundTips: SOUND_TIPS, ruleStories: RULE_STORIES });

const UNITS: readonly UnitRef[] = WORLDS.flatMap((world) => world.units.map((unit) => ({ world, unit })));

export const allUnits = (): readonly UnitRef[] => UNITS;
export const findUnit = (unitId: string): UnitRef | undefined => UNITS.find((r) => r.unit.id === unitId);
export const worldsForLevel = (level: Level): readonly World[] => WORLDS.filter((w) => w.level === level);

/**
 * The units that teach letters, in order. Listening Land (world 0) is left out of everything "taught so far": its words are
 * heard, never read, so they are not known words, not in the word bank and not borrowed by the sound hunt.
 */
const TAUGHT_UNITS: readonly UnitRef[] = UNITS.filter((r) => r.world.id !== LISTENING_WORLD_ID);

/** Units that count as taught before the end of `unitId`: none for a Listening Land unit, whatever it follows. */
function taughtUnits(unitId: string, inclusive: boolean): readonly UnitRef[] {
  if (findUnit(unitId)?.world.id === LISTENING_WORLD_ID) return [];
  const index = TAUGHT_UNITS.findIndex((r) => r.unit.id === unitId);
  if (index < 0) throw new Error(`Unknown unit ${unitId}`);
  return TAUGHT_UNITS.slice(0, inclusive ? index + 1 : index);
}

export function knownWordsBefore(unitId: string): readonly string[] {
  return taughtUnits(unitId, false).flatMap((r) => r.unit.words.map((w) => w.text));
}

export function taughtGraphemesThrough(unitId: string): readonly string[] {
  return [...new Set(taughtUnits(unitId, true).flatMap((r) => r.unit.focus))];
}

/** Units from the first through `unitId` (inclusive), in teaching order. */
const unitsThrough = (unitId: string): readonly Unit[] => taughtUnits(unitId, true).map((r) => r.unit);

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
  for (const { unit } of TAUGHT_UNITS) for (const w of wordsOf(unit)) if (w.picture && !map.has(w.text)) map.set(w.text, w);
  return map;
}

export const heartWordsThrough = (unitId: string): readonly string[] =>
  [...new Set(unitsThrough(unitId).flatMap((u) => u.heartWords))];

export const WORLD_UNIT_COUNT_BY_ID: Readonly<Record<number, number>> =
  { [LISTENING_WORLD_ID]: LISTENING_UNIT_COUNT, ...Object.fromEntries(WORLD_UNIT_COUNTS.map((count, i) => [i + 1, count])) };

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

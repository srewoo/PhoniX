import type { Unit, World } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';
import { checkListeningUnit } from './listeningRules';
import { LISTENING_WORLD_ID } from './listening';
import { checkGames, checkTokens, checkWord, checkWorldSet } from './rules';
import type { MeaningTable } from '../learning/meaning';
import { checkMeanings } from './meaningRules';
import { checkPictures } from './pictureRules';
import { checkSentenceGaps, contextPairs, type PosLookup } from './sentenceRules';

export { WORLD_LEVELS, WORLD_UNIT_COUNTS } from './rules';

interface Taught {
  readonly graphemes: Set<string>;
  readonly words: Set<string>;
  readonly heart: Set<string>;
}

function checkUnitIdentity(world: World, unit: Unit, index: number): string[] {
  const expectedId = `w${world.id}-u${String(index + 1).padStart(2, '0')}`;
  const errors: string[] = [];
  if (unit.id !== expectedId) errors.push(`${unit.id}: expected id ${expectedId}`);
  if (unit.focus.length === 0 && !unit.rule && world.id !== LISTENING_WORLD_ID) errors.push(`${unit.id}: a unit without focus graphemes needs a rule`);
  return errors;
}

function learnFocus(unit: Unit, taught: Taught, catalog: GraphemeCatalog): string[] {
  const errors: string[] = [];
  for (const id of unit.focus) {
    if (catalog.has(id)) taught.graphemes.add(id);
    else errors.push(`${unit.id}: unknown focus grapheme "${id}"`);
  }
  return errors;
}

/** Curriculum-wide inputs for the Sentence Train and meaning round checks. */
interface TrainContext { readonly pairs: ReadonlySet<string>; readonly pos?: PosLookup; readonly meanings?: MeaningTable }

function checkTrainGaps(unit: Unit, taught: Taught, { pairs, pos }: TrainContext): string[] {
  if (!unit.games.includes('sentence-train')) return [];
  return checkSentenceGaps(unit.id, unit.sentences, pairs, new Set([...taught.words, ...taught.heart]), pos);
}

function checkUnit(world: World, unit: Unit, index: number, taught: Taught, catalog: GraphemeCatalog, train: TrainContext): string[] {
  const errors = checkUnitIdentity(world, unit, index);
  // Listening Land (world 0) teaches nothing: its words are checked for spelling and pictures only, and never count as taught.
  const listening = world.id === LISTENING_WORLD_ID;
  errors.push(...checkListeningUnit(unit, listening, catalog));
  errors.push(...learnFocus(unit, taught, catalog));
  unit.heartWords.forEach((h) => taught.heart.add(h));
  const allWords = [...unit.words, ...(unit.uk?.words ?? []), ...unit.nonsense];
  allWords.forEach((word) => errors.push(...checkWord(unit.id, word, taught.graphemes, catalog, !listening)));
  if (world.id >= 2 && unit.words.length < 8) errors.push(`${unit.id}: needs at least 8 words`);
  if (!listening) [...unit.words, ...(unit.uk?.words ?? [])].forEach((w) => taught.words.add(w.text));
  errors.push(...checkGames(unit, world.level, catalog));
  errors.push(...checkTokens(unit.id, unit.sentences.map((s) => s.text), taught.words, taught.heart));
  errors.push(...checkTrainGaps(unit, taught, train));
  if (train.meanings) errors.push(...checkMeanings(unit, taught.graphemes, train.meanings, catalog));
  return errors;
}

export function validateCurriculum(
  worlds: readonly World[],
  catalog: GraphemeCatalog,
  /** partsOfSpeech: word classes for Sentence Train answers and distractors; when given, every distractor must differ in class. */
  /** affixMeanings: when given, prefix/suffix units must carry valid meaning round words (polish C3). */
  opts: { readonly requireAllWorlds: boolean; readonly partsOfSpeech?: PosLookup; readonly affixMeanings?: MeaningTable },
): string[] {
  const errors = checkWorldSet(worlds, opts.requireAllWorlds);
  const taught: Taught = { graphemes: new Set(), words: new Set(), heart: new Set() };
  const pairs = contextPairs(worlds.flatMap((w) => [...w.units.flatMap((u) => u.sentences.map((s) => s.text)), ...(w.storybook?.pages ?? []).map((p) => p.text)]));
  for (const world of [...worlds].sort((a, b) => a.id - b.id)) {
    const train = { pairs, pos: opts.partsOfSpeech, meanings: opts.affixMeanings };
    world.units.forEach((unit, i) => errors.push(...checkUnit(world, unit, i, taught, catalog, train)));
    errors.push(...checkPictures(world));
    const pages = (world.storybook?.pages ?? []).map((p) => p.text);
    if (world.storybook) errors.push(...checkTokens(`${world.slug} storybook`, pages, taught.words, taught.heart));
  }
  return errors;
}

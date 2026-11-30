import type { Unit, World } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';
import { checkGames, checkTokens, checkWord, checkWorldSet } from './rules';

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
  if (unit.focus.length === 0 && !unit.rule) errors.push(`${unit.id}: a unit without focus graphemes needs a rule`);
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

function checkUnit(world: World, unit: Unit, index: number, taught: Taught, catalog: GraphemeCatalog): string[] {
  const errors = checkUnitIdentity(world, unit, index);
  errors.push(...learnFocus(unit, taught, catalog));
  unit.heartWords.forEach((h) => taught.heart.add(h));
  const allWords = [...unit.words, ...(unit.uk?.words ?? []), ...unit.nonsense];
  allWords.forEach((word) => errors.push(...checkWord(unit.id, word, taught.graphemes, catalog)));
  if (world.id >= 2 && unit.words.length < 8) errors.push(`${unit.id}: needs at least 8 words`);
  [...unit.words, ...(unit.uk?.words ?? [])].forEach((w) => taught.words.add(w.text));
  errors.push(...checkGames(unit, world.level, catalog));
  errors.push(...checkTokens(unit.id, unit.sentences.map((s) => s.text), taught.words, taught.heart));
  return errors;
}

export function validateCurriculum(
  worlds: readonly World[],
  catalog: GraphemeCatalog,
  opts: { readonly requireAllWorlds: boolean },
): string[] {
  const errors = checkWorldSet(worlds, opts.requireAllWorlds);
  const taught: Taught = { graphemes: new Set(), words: new Set(), heart: new Set() };
  for (const world of [...worlds].sort((a, b) => a.id - b.id)) {
    world.units.forEach((unit, i) => errors.push(...checkUnit(world, unit, i, taught, catalog)));
    const pages = world.storybook.pages.map((p) => p.text);
    errors.push(...checkTokens(`${world.slug} storybook`, pages, taught.words, taught.heart));
  }
  return errors;
}

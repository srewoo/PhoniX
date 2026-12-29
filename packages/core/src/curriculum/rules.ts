import { GAME_LEVELS, type GameId } from '../model/games';
import type { Unit, Word, World } from '../model/schema';
import type { GraphemeCatalog, Level } from '../model/types';
import { LISTENING_UNIT_COUNT } from './listening';
import { rimeOf, spell, tokenize } from './spell';

/** Units in worlds 1 to 9 (index = world id - 1). World 0, Listening Land, has LISTENING_UNIT_COUNT. */
export const WORLD_UNIT_COUNTS = [10, 8, 15, 10, 14, 16, 17, 8, 12] as const;
export const WORLD_LEVELS: Readonly<Record<number, Level>> = {
  0: 'basic', 1: 'basic', 2: 'basic', 3: 'basic', 4: 'intermediate', 5: 'intermediate', 6: 'intermediate', 7: 'advanced', 8: 'advanced', 9: 'advanced',
};

const DOUBLED_CONSONANTS: ReadonlySet<string> = new Set(['bb', 'dd', 'gg', 'mm', 'nn', 'pp', 'rr', 'tt']);

/** Only the plain doubled consonants count as taught once their single letter is taught. */
const isTaught = (id: string, known: ReadonlySet<string>): boolean =>
  known.has(id) || (DOUBLED_CONSONANTS.has(id) && known.has(id.slice(0, 1)));

/** `taughtOnly: false` (Listening Land): the word must still be spelled by real graphemes, but none needs to be taught. */
export function checkWord(unitId: string, word: Word, known: ReadonlySet<string>, catalog: GraphemeCatalog, taughtOnly = true): string[] {
  const missing = word.graphemes.filter((id) => !catalog.has(id));
  if (missing.length > 0) return missing.map((id) => `${unitId}: word "${word.text}" has unknown grapheme "${id}"`);
  const errors: string[] = [];
  try {
    const spelled = spell(word.graphemes, catalog);
    if (spelled !== word.text) errors.push(`${unitId}: word "${word.text}" is spelled "${spelled}" by its graphemes`);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    errors.push(`${unitId}: word "${word.text}" cannot be spelled: ${reason}`);
  }
  for (const id of taughtOnly ? word.graphemes : []) {
    if (!isTaught(id, known)) errors.push(`${unitId}: word "${word.text}" uses untaught grapheme "${id}"`);
  }
  return errors;
}

const sized = (words: readonly Word[], min: number, max: number) =>
  words.filter((w) => w.graphemes.length >= min && w.graphemes.length <= max);

type GameRule = (unit: Unit, level: Level, catalog: GraphemeCatalog) => string | null;

function checkRhymes(unit: Unit, catalog: GraphemeCatalog): string | null {
  const groups = new Map<string, number>();
  const known = unit.words.filter((w) => w.graphemes.every((id) => catalog.has(id)));
  for (const word of known) {
    const rime = rimeOf(word, catalog);
    groups.set(rime, (groups.get(rime) ?? 0) + 1);
  }
  const usable = [...groups.values()].filter((n) => n >= 2).length;
  return usable >= 2 ? null : 'rhyme-pond needs 2 rhyme groups of 2 words';
}

function checkSorting(unit: Unit): string | null {
  if (unit.focus.length < 2) return 'sorting-baskets needs at least 2 focus graphemes';
  const counts = new Map(unit.focus.map((f) => [f, 0]));
  for (const word of unit.words) {
    const hits = [...new Set(word.graphemes.filter((id) => counts.has(id)))];
    if (hits.length !== 1) return `sorting-baskets word "${word.text}" must contain exactly one focus grapheme`;
    for (const hit of hits) counts.set(hit, (counts.get(hit) ?? 0) + 1);
  }
  const thin = [...counts.entries()].find(([, n]) => n < 2);
  return thin ? `sorting-baskets basket "${thin[0]}" needs at least 2 words` : null;
}

const GAME_RULES: Readonly<Record<GameId, GameRule>> = {
  // Listening Land's own games are checked by `checkListeningUnit`.
  'rhyme-time': () => null, 'clap-beats': () => null, 'sound-talk': () => null, 'i-spy': () => null,
  'sound-pop': (u) => (u.focus.length > 0 ? null : 'sound-pop needs focus graphemes'),
  'sound-slide': (u, level) => {
    // Basic answers are pictures (the child blends by ear), so Basic needs 4 pictured words to pick from.
    const pool = sized(u.words, 2, 4).filter((w) => level !== 'basic' || w.picture);
    return pool.length >= 4 ? null : 'sound-slide needs 4 words with 2-4 graphemes (with pictures in basic worlds)';
  },
  'stepping-stones': (u) => (sized(u.words, 2, 5).length >= 4 ? null : 'stepping-stones needs 4 words with 2-5 graphemes'),
  'build-a-word': (u, level) => {
    const pool = sized(u.words, 2, 6).filter((w) => level !== 'basic' || w.picture);
    return pool.length >= 4 ? null : 'build-a-word needs 4 words with 2-6 graphemes (with pictures in basic worlds)';
  },
  'magic-wand': (u) => (u.words.filter((w) => w.from && w.wand).length >= 4 ? null : 'magic-wand needs 4 words with from and wand'),
  'word-fishing': (u) => (u.nonsense.length >= 4 ? null : 'word-fishing needs at least 4 nonsense words'),
  'rhyme-pond': (u, _level, catalog) => checkRhymes(u, catalog),
  'sorting-baskets': (u) => checkSorting(u),
  'syllable-chop': (u) =>
    u.words.filter((w) => w.syllables && w.syllables.join('') === w.text).length >= 4
      ? null : 'syllable-chop needs 4 words with syllables that join to the word',
  'sentence-train': (u) =>
    u.sentences.filter((s) => s.gap !== undefined && s.gap < tokenize(s.text).length).length >= 3
      ? null : 'sentence-train needs 3 sentences with a valid gap',
};

export function checkGames(unit: Unit, level: Level, catalog: GraphemeCatalog): string[] {
  const errors: string[] = [];
  for (const game of unit.games) {
    if (!GAME_LEVELS[game].includes(level)) errors.push(`${unit.id}: game "${game}" is not allowed for level ${level}`);
    const problem = GAME_RULES[game](unit, level, catalog);
    if (problem) errors.push(`${unit.id}: ${problem}`);
  }
  return errors;
}

export function checkTokens(label: string, texts: readonly string[], words: ReadonlySet<string>, heart: ReadonlySet<string>): string[] {
  const errors = new Set<string>();
  for (const token of texts.flatMap(tokenize)) {
    if (!words.has(token) && !heart.has(token)) errors.add(`${label}: "${token}" is not a taught word or heart word`);
  }
  return [...errors];
}

export function checkWorldSet(worlds: readonly World[], requireAll: boolean): string[] {
  const errors: string[] = [];
  const ids = worlds.map((w) => w.id);
  if (new Set(ids).size !== ids.length) errors.push('curriculum: duplicate world ids');
  for (const world of worlds) {
    if (WORLD_LEVELS[world.id] !== world.level) errors.push(`${world.slug}: level must be ${WORLD_LEVELS[world.id]}`);
    const expected = world.id === 0 ? LISTENING_UNIT_COUNT : WORLD_UNIT_COUNTS[world.id - 1];
    if (requireAll && world.units.length !== expected) errors.push(`${world.slug}: expected ${expected} units, found ${world.units.length}`);
  }
  if (requireAll) {
    for (let id = 0; id <= WORLD_UNIT_COUNTS.length; id++) if (!ids.includes(id)) errors.push(`curriculum: missing world ${id}`);
  }
  return errors;
}

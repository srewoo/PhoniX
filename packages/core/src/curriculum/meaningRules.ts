import { decompose, fitsClass, meaningPhrase, type MeaningTable } from '../learning/meaning';
import type { Unit } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';

const MIN_MEANING_WORDS = 3;

/** Every clip an affix names must have text, or the phrase would show a gap. */
function checkTable(unit: Unit, meanings: MeaningTable): string[] {
  return unit.focus.flatMap((id) => {
    const m = meanings.affixes.get(id);
    return [m?.before, m?.after].filter((k): k is string => k !== undefined && !meanings.texts[k])
      .map((k) => `meaning table: "${id}" names clip "${k}" with no text`);
  });
}

/**
 * A fair distractor exists, so the round cannot be solved by grammar alone: the affix always offers the plain base word,
 * or another taught affix fits the same word class and gives a different phrase.
 */
function hasFairDistractor(base: string, affix: string, taught: ReadonlySet<string>, meanings: MeaningTable): boolean {
  const own = meanings.affixes.get(affix);
  if (!own) return false;
  if (own.withBase) return true;
  const answer = meaningPhrase(base, own, meanings.texts).text;
  return [...taught].some((id) => id !== affix && fitsClass(own, meanings.affixes.get(id))
    && meaningPhrase(base, meanings.affixes.get(id) ?? null, meanings.texts).text !== answer);
}

function checkWordMeaning(unit: Unit, text: string, taught: ReadonlySet<string>, meanings: MeaningTable, catalog: GraphemeCatalog): { errors: string[]; affix?: string } {
  const word = unit.words.find((w) => w.text === text);
  if (!word) return { errors: [`${unit.id}: meaning word "${text}" is not a word of this unit`] };
  const parts = decompose(word, unit.focus, meanings, catalog);
  if (!parts) return { errors: [`${unit.id}: meaning word "${text}" is not a taught base (from) plus one of the unit affixes`] };
  const errors: string[] = [];
  if (word.graphemes.some((id) => id !== parts.affix && !taught.has(id))) errors.push(`${unit.id}: meaning word "${text}" has an untaught base "${parts.base}"`);
  if (!hasFairDistractor(parts.base, parts.affix, taught, meanings)) errors.push(`${unit.id}: meaning word "${text}" has no fair distractor (a taught affix that fits its word class, or the base word)`);
  return { errors, affix: parts.affix };
}

/**
 * Meaning round content (polish C3): a unit that teaches affixes with a meaning lists at least 3 meaning words; each is a
 * word of the unit that splits into a taught base and one unit affix; every such affix is covered; distractors exist.
 */
export function checkMeanings(unit: Unit, taught: ReadonlySet<string>, meanings: MeaningTable, catalog: GraphemeCatalog): string[] {
  const affixes = unit.focus.filter((id) => meanings.affixes.has(id));
  const words = unit.meanings ?? [];
  if (affixes.length === 0 && words.length === 0) return [];
  if (words.length < MIN_MEANING_WORDS) {
    return [`${unit.id}: teaches affixes with a meaning (${affixes.join(', ')}), so it needs at least ${MIN_MEANING_WORDS} meaning words`];
  }
  const errors = checkTable(unit, meanings);
  const covered = new Set<string>();
  for (const text of words) {
    const result = checkWordMeaning(unit, text, taught, meanings, catalog);
    errors.push(...result.errors);
    if (result.affix) covered.add(result.affix);
  }
  for (const id of affixes) if (!covered.has(id)) errors.push(`${unit.id}: no meaning word for affix "${id}"`);
  return errors;
}

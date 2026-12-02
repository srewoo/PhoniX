import { wordAudioKey } from '../curriculum/resolve';
import { spell } from '../curriculum/spell';
import type { Unit, Word } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';
import type { Rng } from '../util/rng';
import type { Phrase, PickRound } from './rounds';

export type WordClass = 'noun' | 'verb' | 'adjective';

/**
 * What an affix means, as instruction clips around the base word: un is "not ___", re is "___ again".
 * `takes` lists the kinds of base word the affix joins, so distractors can prefer affixes that fit the same base.
 */
export interface AffixMeaning {
  readonly affix: string;
  readonly before?: string;
  readonly after?: string;
  readonly takes: readonly WordClass[];
  /** Always offer the plain base word as a choice ("cat" against "more than one cat"): the honest contrast for this affix. */
  readonly withBase?: boolean;
}

export interface MeaningTable {
  readonly affixes: ReadonlyMap<string, AffixMeaning>;
  /** Text of each instruction clip the table names. */
  readonly texts: Readonly<Record<string, string>>;
}

/** Option id for the plain base word, used only when too few other affixes are taught. */
export const BASE_OPTION = 'base';
const OPTIONS = 3;
/** Meaning rounds in the lesson step; one more word is kept back for the check. */
export const MEANING_STEP_SIZE = 4;

/** The phrase for base + affix ("not fair"), or the plain base when there is no affix. */
export function meaningPhrase(base: string, meaning: AffixMeaning | null, texts: MeaningTable['texts']): Phrase {
  const keys = [meaning?.before, wordAudioKey(base), meaning?.after].filter((k): k is string => k !== undefined);
  const text = keys.map((k) => (k.startsWith('word.') ? base : texts[k] ?? '')).join(' ');
  return { text, keys };
}

/**
 * A word's taught base and the unit affix it carries, or null when its letters are not exactly base + affix
 * (one meaning affix from the focus, at the start or the end, and the other graphemes spell `from`).
 */
export function decompose(word: Word, focus: readonly string[], meanings: MeaningTable, catalog: GraphemeCatalog): { base: string; affix: string } | null {
  const affixes = word.graphemes.filter((id) => focus.includes(id) && meanings.affixes.has(id));
  const affix = affixes[0];
  if (affixes.length !== 1 || !affix || !word.from) return null;
  const at = word.graphemes.indexOf(affix);
  if (at !== 0 && at !== word.graphemes.length - 1) return null;
  const rest = word.graphemes.filter((_, i) => i !== at);
  const display = catalog.get(affix)?.display ?? '';
  const joined = at === 0 ? display + word.from : word.from + display;
  try {
    return joined === word.text && spell(rest, catalog) === word.from ? { base: word.from, affix } : null;
  } catch {
    return null;
  }
}

/** True when an affix joins the same kind of base word as the answer, so its phrase is grammatical with that base. */
export const fitsClass = (answer: AffixMeaning, other: AffixMeaning | undefined): boolean =>
  other?.takes.some((c) => answer.takes.includes(c)) ?? false;

/**
 * Other taught affixes in order of fairness: ones that fit the base's word class first (the unit's own before the
 * rest), so a round cannot be solved by grammar alone; affixes that do not fit come last, only as filler.
 */
function distractorOrder(answer: AffixMeaning, unit: Unit, taught: readonly string[], meanings: MeaningTable, rng: Rng): string[] {
  const others = rng.shuffle([...new Set(taught)].filter((id) => id !== answer.affix && meanings.affixes.has(id)));
  const rank = (id: string) => (fitsClass(answer, meanings.affixes.get(id)) ? 0 : 2) + (unit.focus.includes(id) ? 0 : 1);
  return [...others].sort((a, b) => rank(a) - rank(b));
}

interface MeaningInput {
  readonly unit: Unit;
  readonly catalog: GraphemeCatalog;
  readonly taughtGraphemes: readonly string[];
  readonly meanings: MeaningTable;
  readonly rng: Rng;
}

function meaningRound(word: Word, parts: { base: string; affix: string }, input: MeaningInput): PickRound {
  const { meanings, rng } = input;
  const answer = meanings.affixes.get(parts.affix) as AffixMeaning;
  const phrases: Record<string, Phrase> = { [parts.affix]: meaningPhrase(parts.base, answer, meanings.texts) };
  if (answer.withBase) phrases[BASE_OPTION] = meaningPhrase(parts.base, null, meanings.texts);
  const used = new Set(Object.values(phrases).map((p) => p.text));
  for (const id of distractorOrder(answer, input.unit, input.taughtGraphemes, meanings, rng)) {
    if (Object.keys(phrases).length >= OPTIONS) break;
    const phrase = meaningPhrase(parts.base, meanings.affixes.get(id) ?? null, meanings.texts);
    if (!used.has(phrase.text)) { phrases[id] = phrase; used.add(phrase.text); }
  }
  if (Object.keys(phrases).length < OPTIONS) phrases[BASE_OPTION] = meaningPhrase(parts.base, null, meanings.texts);
  return {
    itemId: `m:${word.text}`, prompt: wordAudioKey(word.text), word: word.text, display: 'meaning',
    options: rng.shuffle(Object.keys(phrases)), answer: parts.affix, phrases,
  };
}

/** One round per meaning word, affixes interleaved (un, re, un, re...) so a short step meets every affix. */
export function buildMeaningRounds(input: MeaningInput): PickRound[] {
  const { unit, rng } = input;
  const byAffix = new Map<string, PickRound[]>();
  for (const text of unit.meanings ?? []) {
    const word = unit.words.find((w) => w.text === text);
    const parts = word ? decompose(word, unit.focus, input.meanings, input.catalog) : null;
    if (!word || !parts) continue;
    byAffix.set(parts.affix, [...(byAffix.get(parts.affix) ?? []), meaningRound(word, parts, input)]);
  }
  const queues = rng.shuffle([...byAffix.values()].map((q) => rng.shuffle(q)));
  const out: PickRound[] = [];
  while (queues.some((q) => q.length > 0)) for (const q of queues) { const r = q.shift(); if (r) out.push(r); }
  return out;
}

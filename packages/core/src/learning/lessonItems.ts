import type { Unit, Word } from '../model/schema';
import type { GraphemeCatalog, Level } from '../model/types';
import type { Rng } from '../util/rng';
import { buildMeaningRounds, MEANING_STEP_SIZE, type MeaningTable } from './meaning';
import { graphemePick, heartPick, pictureWordPick, spokenWordPick, wordPick, type PickRound } from './rounds';

export const CHECK_SIZE = 5;
export const WARMUP_SIZE = 3;
const GRAPHEME_ITEMS = 2;
const MIN_CHECK = 3;

export interface ItemInput {
  readonly unit: Unit;
  readonly catalog: GraphemeCatalog;
  readonly taughtGraphemes: readonly string[];
  readonly knownWords: readonly string[];
  readonly rng: Rng;
  /** Basic gets picture options for word items (spec section 3: no reading required). Defaults to intermediate. */
  readonly level?: Level;
  /** Picture (emoji) per word for this unit and every earlier unit. */
  readonly pictures?: ReadonlyMap<string, string>;
  /** Every word taught so far, so due word items from earlier units can be reviewed. */
  readonly wordBank?: ReadonlyMap<string, Word>;
  /** Every pictured word in the curriculum: the sound hunt (by ear only) may borrow words not taught yet. */
  readonly pictureBank?: ReadonlyMap<string, Word>;
  /** Other names a child might give a picture, as first-sound grapheme ids: the hunt drops words that would flip an answer. */
  readonly pictureAlts?: ReadonlyMap<string, readonly string[]>;
  /** Heart words taught so far (earlier units and this one). */
  readonly heartPool?: readonly string[];
  /** Affix meanings: prefix/suffix units get a meaning step and a meaning item in the check (polish C3). */
  readonly affixMeanings?: MeaningTable;
}

/** A word item for this level: Basic gets a picture item, or null when the word has no usable pictures. */
function wordItem(word: Word, candidates: readonly string[], input: ItemInput): PickRound | null {
  if (input.level !== 'basic') return wordPick(word, candidates, input.rng);
  return pictureWordPick(word, candidates, input.pictures ?? new Map(), input.rng);
}

/** A word item a Basic child can always answer: a picture if there is one, otherwise the spoken form. */
const audioFirstItem = (word: Word, candidates: readonly string[], input: ItemInput): PickRound =>
  wordItem(word, candidates, input) ?? spokenWordPick(word, candidates, input.rng);

function heartItem(text: string, input: ItemInput): PickRound {
  const { rng } = input;
  const hearts = rng.shuffle([...new Set([...(input.heartPool ?? []), ...input.unit.heartWords])].filter((h) => h !== text));
  const fillers = rng.shuffle(input.knownWords.filter((k) => k !== text && !hearts.includes(k)));
  return heartPick(text, [...hearts, ...fillers].slice(0, 2), rng);
}

/**
 * Check: two sounds, one heart word when taught (not on Basic: a heart word must be read, and Basic is scored only on
 * what a non-reader can show), then words; short on words, it tops up with more sounds.
 */
export function buildCheck(input: ItemInput, extra: readonly PickRound[] = []): PickRound[] {
  const { unit, catalog, taughtGraphemes, knownWords, rng } = input;
  const focus = rng.shuffle(unit.focus.filter((id) => catalog.has(id)));
  const hearts = unit.heartWords.length > 0 && input.level !== 'basic' ? [heartItem(rng.shuffle(unit.heartWords)[0] as string, input)] : [];
  const candidates = [...unit.words.map((w) => w.text), ...knownWords];
  const roomForWords = CHECK_SIZE - Math.min(GRAPHEME_ITEMS, focus.length) - hearts.length - extra.length;
  const words = rng.shuffle(unit.words)
    .map((w) => wordItem(w, candidates, input))
    .filter((r): r is PickRound => r !== null)
    .slice(0, Math.max(0, roomForWords));
  const soundCount = Math.min(focus.length, CHECK_SIZE - hearts.length - extra.length - words.length);
  const sounds = focus.slice(0, soundCount).map((id) => graphemePick(id, catalog, taughtGraphemes, rng));
  const items = [...sounds, ...hearts, ...extra, ...words];
  return rng.shuffle([...items, ...spokenFallback(items, candidates, input)]);
}

/** A late Basic unit with no pictures and one sound (th) would get a one-item check; spoken word items fill it then. */
function spokenFallback(items: readonly PickRound[], candidates: readonly string[], input: ItemInput): PickRound[] {
  if (input.level !== 'basic' || items.length >= MIN_CHECK) return [];
  const used = new Set(items.map((r) => r.itemId));
  return input.unit.words.filter((w) => !used.has(`w:${w.text}`)).slice(0, CHECK_SIZE - items.length)
    .map((w) => spokenWordPick(w, candidates, input.rng));
}

function reviewItem(itemId: string, input: ItemInput): PickRound | null {
  const [kind, value = ''] = [itemId.slice(0, 2), itemId.slice(2)];
  if (kind === 'g:') return input.catalog.has(value) ? graphemePick(value, input.catalog, input.taughtGraphemes, input.rng) : null;
  if (kind === 'h:') return heartItem(value, input);
  const word = kind === 'w:' ? input.wordBank?.get(value) : undefined;
  if (!word) return null;
  const candidates = [...input.knownWords, ...input.unit.words.map((w) => w.text)];
  return input.level === 'basic' ? audioFirstItem(word, candidates, input) : wordPick(word, candidates, input.rng);
}

/**
 * Warm-up: up to three due items, weakest first. At most one word and one heart word, so sounds always get slots
 * however many words are due; words and heart words only fill spare slots. Call it with every due item: nothing
 * is filtered out after a limit, so an item that cannot be shown never starves the rest.
 */
export function buildWarmup(dueItemIds: readonly string[], input: ItemInput): PickRound[] {
  const items = dueItemIds.map((id) => reviewItem(id, input)).filter((r): r is PickRound => r !== null);
  const kind = (r: PickRound) => r.itemId.slice(0, 2);
  const capped = [items.find((r) => kind(r) === 'w:'), items.find((r) => kind(r) === 'h:')].filter((r): r is PickRound => r !== undefined);
  const sounds = items.filter((r) => kind(r) === 'g:').slice(0, Math.max(WARMUP_SIZE - capped.length, 1));
  const chosen = [...sounds, ...capped].slice(0, WARMUP_SIZE);
  for (const r of items) if (chosen.length < WARMUP_SIZE && !chosen.includes(r)) chosen.push(r);
  return items.filter((r) => chosen.includes(r));
}

/** Meaning rounds for a prefix/suffix unit: up to four for the meaning step, and one more held back for the check. */
export function buildMeaning(input: ItemInput): { readonly step: PickRound[]; readonly check: PickRound[] } {
  if (!input.affixMeanings) return { step: [], check: [] };
  const rounds = buildMeaningRounds({ ...input, meanings: input.affixMeanings });
  const size = Math.min(MEANING_STEP_SIZE, rounds.length - 1);
  if (size < 1) return { step: [], check: [] };
  return { step: rounds.slice(0, size), check: rounds.slice(size, size + 1) };
}

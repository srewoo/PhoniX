import type { Word, Unit } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';
import type { Rng } from '../util/rng';

/** A sound hunt has this many rounds at most, and is skipped when fewer than HUNT_MIN can be built. */
export const HUNT_MAX = 6;
export const HUNT_MIN = 4;

/** "Does <word> start with <sound>?" A pictured word and the sound asked about; `yes` is the right answer. */
export interface HuntRound {
  readonly itemId: string;
  readonly word: string;
  /** The word's picture (emoji). */
  readonly picture: string;
  /** Grapheme id of the sound asked about. */
  readonly sound: string;
  /** Grapheme id the word really starts with (said when the child misses: "pig starts with p"). */
  readonly first: string;
  readonly yes: boolean;
}

export interface HuntInput {
  readonly unit: Unit;
  readonly catalog: GraphemeCatalog;
  readonly pictures?: ReadonlyMap<string, string>;
  /** Every word taught so far (distractors and "yes" words may come from earlier units). */
  readonly wordBank?: ReadonlyMap<string, Word>;
  /**
   * Every pictured word in the curriculum. The hunt is by ear (nothing is read), so words not taught yet may fill in when
   * the taught ones are too few or too alike; taught words are always preferred.
   */
  readonly pictureBank?: ReadonlyMap<string, Word>;
  /**
   * Other names a child could give a word's picture, as the grapheme id each starts with (hen 🐔 is also "chicken": ch).
   * A word is not asked about a sound when one of its other names would flip the answer.
   */
  readonly pictureAlts?: ReadonlyMap<string, readonly string[]>;
  /** Most rounds to build (default HUNT_MAX); short lessons use 4. */
  readonly max?: number;
  readonly rng: Rng;
}

interface Pictured { readonly word: Word; readonly picture: string }
interface Sound { readonly phoneme: string; readonly lead: string; readonly yes: Pictured[]; readonly no: Pictured[] }

/** The sounds a child can hear a word start with: consonants of the focus, once per phoneme (c and k are one sound). */
function huntSounds(input: HuntInput, pool: readonly Pictured[]): Sound[] {
  const { unit, catalog } = input;
  const starts = (id: string) => pool.some((p) => p.word.graphemes[0] === id);
  const byPhoneme = new Map<string, string[]>();
  for (const id of unit.focus) {
    const g = catalog.get(id);
    if (g?.kind === 'consonant' && g.phoneme) byPhoneme.set(g.phoneme, [...(byPhoneme.get(g.phoneme) ?? []), id]);
  }
  const sounds: Sound[] = [];
  for (const [phoneme, ids] of byPhoneme) {
    const lead = ids.find(starts); // ck, ff, ll, ss ... never start a word, so they cannot be asked about
    if (!lead) continue;
    const letters = ids.map((id) => (catalog.get(id)?.display ?? id)[0]);
    const phonemeOf = (id: string | undefined) => (id ? catalog.get(id)?.phoneme : undefined);
    // A picture with a rival name that answers the other way is no use for this sound (🐔 hen, chicken, for ch).
    const unflipped = (p: Pictured, answer: boolean) =>
      (input.pictureAlts?.get(p.word.text) ?? []).every((first) => (phonemeOf(first) === phoneme) === answer);
    const yes = pool.filter((p) => phonemeOf(p.word.graphemes[0]) === phoneme && ids.includes(p.word.graphemes[0] as string) && unflipped(p, true));
    // Clearly not the sound: it is nowhere in the word (not even at the end: pan for /n/, or second: spot for /p/), and
    // the first letter differs too (not ship for /s/).
    const no = pool.filter((p) => !p.word.graphemes.some((id) => phonemeOf(id) === phoneme) && !letters.includes(p.word.text[0] as string) && unflipped(p, false));
    sounds.push({ phoneme, lead, yes, no });
  }
  return sounds.filter((s) => s.yes.length > 0 && s.no.length >= 2);
}

/** Takes the next unused word from the sounds' pools, starting at sound `i` (words and pictures are never repeated). */
function take(sounds: readonly Sound[], kind: 'yes' | 'no', i: number, used: Set<string>, pics: Set<string>): { s: Sound; p: Pictured } | null {
  for (let k = 0; k < sounds.length; k++) {
    const s = sounds[(i + k) % sounds.length] as Sound;
    const p = s[kind].find((c) => !used.has(c.word.text) && !pics.has(c.picture));
    if (p) return { s, p };
  }
  return null;
}

/**
 * Rounds for the "Does it start with ...?" step: 4 to 6 pictured words, about half of them a yes, asked about the unit's
 * consonant sounds in turn. Returns [] when the unit has no usable consonant sound or too few pictured words.
 * A "no" word has the sound nowhere and a different first letter (never ship for /s/, spot or pan for /p/, /n/); a "yes" word is one whose
 * first grapheme is one of the unit's own sounds.
 */
export function pickHuntRounds(input: HuntInput): HuntRound[] {
  const seen = new Set<string>();
  const collect = (words: Iterable<Word>): Pictured[] => {
    const out: Pictured[] = [];
    for (const word of words) {
      const picture = input.pictures?.get(word.text) ?? word.picture;
      if (!picture || seen.has(word.text) || word.from) continue;
      seen.add(word.text);
      out.push({ word, picture });
    }
    return out;
  };
  const taught = collect([...input.unit.words, ...(input.wordBank?.values() ?? [])]);
  // Taught words first (the take order prefers earlier words), then the rest of the curriculum.
  const pool = [...input.rng.shuffle(taught), ...input.rng.shuffle(collect(input.pictureBank?.values() ?? []))];
  const sounds = input.rng.shuffle(huntSounds(input, pool));
  if (sounds.length === 0) return [];
  const kinds = input.rng.shuffle(Array.from({ length: Math.max(HUNT_MIN, Math.min(HUNT_MAX, input.max ?? HUNT_MAX)) }, (_, i) => (i % 2 === 0 ? 'yes' : 'no') as 'yes' | 'no'));
  const used = new Set<string>();
  const pics = new Set<string>();
  const rounds: HuntRound[] = [];
  for (const [i, kind] of kinds.entries()) {
    const got = take(sounds, kind, i, used, pics);
    if (!got) continue;
    used.add(got.p.word.text); pics.add(got.p.picture);
    const first = got.p.word.graphemes[0] as string;
    const sound = kind === 'no' ? got.s.lead : (input.unit.focus.includes(first) ? first : got.s.lead);
    rounds.push({ itemId: `hunt:${got.p.word.text}:${sound}`, word: got.p.word.text, picture: got.p.picture, sound, first, yes: kind === 'yes' });
  }
  const yes = rounds.filter((r) => r.yes).length;
  return rounds.length >= HUNT_MIN && yes >= 2 && rounds.length - yes >= 2 ? rounds : [];
}

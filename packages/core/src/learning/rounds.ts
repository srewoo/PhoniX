import { graphemeAudioKey, wordAudioKey } from '../curriculum/resolve';
import type { Word } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';
import type { Rng } from '../util/rng';

export interface PickRound {
  readonly itemId: string;
  readonly prompt: string;
  readonly options: readonly string[];
  readonly answer: string;
  /** grapheme: show grapheme labels; word: written words; picture: emoji pictures (Basic, no reading needed). */
  /** spoken: Basic audio-first word item; options are said aloud (ear buttons), never read. */
  /** meaning: a word built from base + affix is shown and said; options are spoken and written meaning phrases. */
  readonly display: 'grapheme' | 'word' | 'picture' | 'spoken' | 'meaning';
  /** Picture per option when display is 'picture'. */
  readonly pictures?: Readonly<Record<string, string>>;
  /** Grapheme ids of the answer, so feedback can sound it out ("s-a-t, sat"). */
  readonly sounds?: readonly string[];
  /** meaning rounds: the word the child hears and sees ("unkind"). */
  readonly word?: string;
  /** meaning rounds: the phrase per option, written and as the clips that say it. */
  readonly phrases?: Readonly<Record<string, Phrase>>;
}

export interface Phrase {
  readonly text: string;
  readonly keys: readonly string[];
}

export function graphemePick(
  graphemeId: string, catalog: GraphemeCatalog, pool: readonly string[], rng: Rng, optionCount = 3,
): PickRound {
  const target = catalog.get(graphemeId);
  if (!target) throw new Error(`Unknown grapheme "${graphemeId}"`);
  // Distractors must sound different AND look different: "o" (hot) and "o" (go) share a display.
  const seenDisplays = new Set([target.display]);
  const distractors = rng
    .shuffle(pool.filter((id) => id !== graphemeId && catalog.get(id)?.phoneme !== target.phoneme))
    .filter((id) => {
      const display = catalog.get(id)?.display ?? id;
      if (seenDisplays.has(display)) return false;
      seenDisplays.add(display);
      return true;
    })
    .slice(0, optionCount - 1);
  return {
    itemId: `g:${graphemeId}`,
    prompt: graphemeAudioKey(target),
    options: rng.shuffle([graphemeId, ...distractors]),
    answer: graphemeId,
    display: 'grapheme',
  };
}

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0] as number;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = row[j] as number;
      row[j] = Math.min((row[j] as number) + 1, (row[j - 1] as number) + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = temp;
    }
  }
  return row[b.length] as number;
}

/** Distractors that sound close to the target (ship: chip, shop, sip) train real discrimination. */
export function minimalPairs(target: string, candidates: readonly string[], count: number, rng: Rng): string[] {
  const unique = [...new Set(candidates)].filter((c) => c !== target);
  return rng
    .shuffle(unique)
    .map((word) => ({ word, score: editDistance(target, word) + (word.length === target.length ? 0 : 0.5) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, count)
    .map((x) => x.word);
}

export function wordPick(word: Word, candidates: readonly string[], rng: Rng, optionCount = 3): PickRound {
  const distractors = minimalPairs(word.text, candidates, optionCount - 1, rng);
  return {
    itemId: `w:${word.text}`,
    prompt: wordAudioKey(word.text),
    options: rng.shuffle([word.text, ...distractors]),
    answer: word.text,
    display: 'word',
    sounds: word.graphemes,
  };
}

/**
 * Basic word item a pre-reader can answer: hear the word, pick its picture. Distractors are pictured minimal pairs
 * with distinct pictures. Null when the word or two distractors have no picture.
 */
export function pictureWordPick(
  word: Word, candidates: readonly string[], pictures: ReadonlyMap<string, string>, rng: Rng, optionCount = 3,
): PickRound | null {
  const own = pictures.get(word.text);
  if (!own) return null;
  const seen = new Set([own]);
  const pictured = [...new Set(candidates)].filter((c) => {
    const pic = pictures.get(c);
    return c !== word.text && pic !== undefined && pic !== own;
  });
  const distractors = minimalPairs(word.text, pictured, pictured.length, rng).filter((c) => {
    const pic = pictures.get(c) as string;
    if (seen.has(pic)) return false;
    seen.add(pic);
    return true;
  }).slice(0, optionCount - 1);
  if (distractors.length < optionCount - 1) return null;
  const options = rng.shuffle([word.text, ...distractors]);
  return {
    itemId: `w:${word.text}`, prompt: wordAudioKey(word.text), options, answer: word.text, display: 'picture',
    pictures: Object.fromEntries(options.map((o) => [o, pictures.get(o) as string])), sounds: word.graphemes,
  };
}

/**
 * Basic word item with no picture: the child hears the separate sounds, then picks the word that is said back to
 * them from three spoken options (oral blending, no reading).
 */
export function spokenWordPick(word: Word, candidates: readonly string[], rng: Rng, optionCount = 3): PickRound {
  return { ...wordPick(word, candidates, rng, optionCount), display: 'spoken' };
}

/** Heart (tricky) word item: hear it, find it among other heart words. Heart words are learned by sight. */
export function heartPick(text: string, pool: readonly string[], rng: Rng, optionCount = 3): PickRound {
  const others = rng.shuffle([...new Set(pool)].filter((w) => w !== text)).slice(0, optionCount - 1);
  return {
    itemId: `h:${text}`, prompt: wordAudioKey(text), options: rng.shuffle([text, ...others]), answer: text, display: 'word',
  };
}

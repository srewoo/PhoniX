import { graphemeAudioKey, wordAudioKey } from '../curriculum/resolve';
import type { Word } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';
import type { Rng } from '../util/rng';

export interface PickRound {
  readonly itemId: string;
  readonly prompt: string;
  readonly options: readonly string[];
  readonly answer: string;
  readonly display: 'grapheme' | 'word';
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
  };
}

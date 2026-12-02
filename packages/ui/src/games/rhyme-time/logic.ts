import type { Unit } from '@phonix/core';
import type { GameContext } from '../types';

/** "Do these rhyme?": two pictured words and a yes or no. */
export interface PairRound {
  readonly kind: 'pair'; readonly itemId: string; readonly a: string; readonly b: string; readonly yes: boolean;
  /** Picture (emoji) per word, so the screen shows pictures and never the written words. */
  readonly pictures: Readonly<Record<string, string>>;
}
/** "Which one rhymes with cat?": a pictured word and three pictures to pick from. */
export interface PickRhymeRound {
  readonly kind: 'pick'; readonly itemId: string; readonly target: string; readonly options: readonly string[]; readonly answer: string;
  readonly pictures: Readonly<Record<string, string>>;
}
export type RhymeRound = PairRound | PickRhymeRound;

export const RHYME_DEFAULT_ROUNDS = 6;
/** Every lesson ends its rhyme game with this many "which one rhymes" rounds, after the yes/no ones. */
export const RHYME_PICKS = 2;

/** Picture (emoji) per word of the unit. */
export const picturesOf = (unit: Unit): ReadonlyMap<string, string> =>
  new Map(unit.words.flatMap((w) => (w.picture ? [[w.text, w.picture] as const] : [])));

const picturesFor = (pics: ReadonlyMap<string, string>, words: readonly string[]): Record<string, string> =>
  Object.fromEntries(words.map((w) => [w, pics.get(w) as string]));

/**
 * Rounds for Rhyme time: yes/no pairs first (half yes, half no, in a shuffled order), then RHYME_PICKS rounds of "which one
 * rhymes with". Every round uses its own rhyme group(s) and no word or picture twice, so nothing repeats. A "no" pair never
 * starts with the same sound, so it cannot be told apart by the start alone. Everything is by ear; nothing is written.
 */
export function buildRhymeTimeRounds(unit: Unit, ctx: GameContext): RhymeRound[] {
  const groups = (unit.listen?.rhymes ?? []).map((g) => [...g]);
  const pics = picturesOf(unit);
  const { rng } = ctx;
  const total = Math.max(RHYME_PICKS + 1, ctx.count ?? RHYME_DEFAULT_ROUNDS);
  const pairKinds = rng.shuffle(Array.from({ length: total - RHYME_PICKS }, (_, i) => (i % 2 === 0 ? 'yes' : 'no') as 'yes' | 'no'));
  const order = rng.shuffle(groups.map((_, i) => i));
  let turn = 0;
  const nextGroup = (): string[] => groups[order[turn++ % order.length] as number] as string[];
  const used = new Set<string>();
  const usedPics = new Set<string>();
  const take = (word: string) => { used.add(word); usedPics.add(pics.get(word) as string); };
  const rounds: RhymeRound[] = [];
  for (const kind of pairKinds) {
    if (kind === 'yes') {
      const [a, b] = rng.shuffle(nextGroup()) as [string, string];
      take(a); take(b);
      rounds.push({ kind: 'pair', itemId: `l:rhyme:${a}:${b}`, a, b, yes: true, pictures: picturesFor(pics, [a, b]) });
      continue;
    }
    const first = rng.shuffle(nextGroup())[0] as string;
    const otherWords = rng.shuffle(nextGroup()).filter((w) => w[0] !== first[0] && !usedPics.has(pics.get(w) as string));
    const b = (otherWords[0] ?? rng.shuffle(nextGroup())[0]) as string;
    take(first); take(b);
    rounds.push({ kind: 'pair', itemId: `l:rhyme:${first}:${b}`, a: first, b, yes: false, pictures: picturesFor(pics, [first, b]) });
  }
  for (let i = 0; i < RHYME_PICKS; i++) {
    const family = nextGroup();
    const [target, answer] = rng.shuffle(family) as [string, string];
    const others = rng.shuffle(groups.filter((g) => g !== family).flat())
      .filter((w) => pics.get(w) !== pics.get(target) && pics.get(w) !== pics.get(answer));
    const picked: string[] = [];
    for (const w of others) if (picked.length < 2 && !picked.some((p) => pics.get(p) === pics.get(w))) picked.push(w);
    take(target); take(answer);
    rounds.push({ kind: 'pick', itemId: `l:pick:${target}`, target, answer, options: rng.shuffle([answer, ...picked]), pictures: picturesFor(pics, [target, answer, ...picked]) });
  }
  return rounds;
}

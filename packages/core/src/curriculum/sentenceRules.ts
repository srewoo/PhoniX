import type { Sentence } from '../model/schema';

/** Word classes for Sentence Train answers and distractors ("function": with, them, than, into ...). */
export type PartOfSpeech = 'noun' | 'verb' | 'adjective' | 'adverb' | 'function';
export type PosLookup = Readonly<Record<string, PartOfSpeech>>;
import { tokenize } from './spell';

/** Every adjacent word pair ("the robot", "robot sat") across a set of texts. */
export function contextPairs(texts: readonly string[]): ReadonlySet<string> {
  const pairs = new Set<string>();
  for (const text of texts) {
    const tokens = tokenize(text);
    for (let i = 1; i < tokens.length; i++) pairs.add(`${tokens[i - 1]} ${tokens[i]}`);
  }
  return pairs;
}

/** Words that sound the same: a homophone of the answer "fits" when heard (be/bee), so it is never a distractor. */
const HOMOPHONE_GROUPS: readonly (readonly string[])[] = [
  ['be', 'bee'], ['see', 'sea'], ['to', 'too', 'two'], ['no', 'know'], ['by', 'buy', 'bye'], ['there', 'their'],
  ['for', 'four'], ['sun', 'son'], ['tail', 'tale'], ['meat', 'meet'], ['sail', 'sale'], ['hear', 'here'],
  ['right', 'write'], ['night', 'knight'], ['not', 'knot'], ['flour', 'flower'], ['pair', 'pear'], ['dear', 'deer'],
  ['week', 'weak'], ['road', 'rode'], ['blew', 'blue'], ['threw', 'through'], ['new', 'knew'], ['one', 'won'],
  ['hole', 'whole'], ['wood', 'would'], ['eight', 'ate'], ['i', 'eye'], ['hi', 'high'], ['made', 'maid'],
  ['plain', 'plane'], ['rain', 'rein'], ['tide', 'tied'], ['peace', 'piece'], ['mail', 'male'], ['wait', 'weight'],
];

export const areHomophones = (a: string, b: string): boolean =>
  a !== b && HOMOPHONE_GROUPS.some((g) => g.includes(a) && g.includes(b));

/** Endings that let a child pick "the odd one out" by shape alone when both distractors share one and the answer does not. */
const TELL_SUFFIXES: readonly string[] = ['ly', 'ful', 'less', 'ing', 'ed', 'er', 'est'];

function sharedTell(answer: string, [a, b]: readonly string[]): string | undefined {
  return TELL_SUFFIXES.find((sfx) => a?.endsWith(sfx) && b?.endsWith(sfx) && !answer.endsWith(sfx));
}

function distractorProblem(
  d: string, answer: string, left: string | undefined, right: string | undefined,
  pairs: ReadonlySet<string>, taught: ReadonlySet<string>,
): string | null {
  if (d === answer) return 'is the answer';
  if (areHomophones(d, answer)) return `sounds the same as the answer "${answer}"`;
  if (!taught.has(d)) return 'is not a taught word';
  // Strict: either neighbour matching elsewhere ("the robot" or "robot sat") is enough to reject.
  const contexts = [left ? `${left} ${d}` : null, right ? `${d} ${right}` : null].filter((c): c is string => c !== null);
  if (!contexts.some((c) => pairs.has(c))) return null;
  return `could fit the gap (${contexts.map((c) => `"${c}"`).join(' or ')} appears elsewhere)`;
}

/**
 * Sentence Train must never mark a right reader wrong, so every gap carries two authored distractors that cannot fill
 * it. Heuristic gate: a distractor is rejected if it sits next to the gap's neighbours anywhere in the curriculum
 * (the review's case: "the ? sat in the garden" offered "robot", and "The robot sat on the carpet" exists).
 * With a part-of-speech lookup, every distractor must also be of a different word class from the answer, so it is
 * grammatically impossible in the slot ("The jumped sat in the garden"), never merely odd in meaning.
 */
export function checkSentenceGaps(
  unitId: string, sentences: readonly Sentence[], pairs: ReadonlySet<string>, taught: ReadonlySet<string>, pos?: PosLookup,
): string[] {
  const errors: string[] = [];
  sentences.forEach((s, i) => {
    if (s.gap === undefined) return;
    const tokens = tokenize(s.text);
    const answer = tokens[s.gap] ?? '';
    if (!s.distractors || s.distractors.length !== 2) {
      errors.push(`${unitId}: sentence ${i} needs two distractors`);
      return;
    }
    for (const d of s.distractors) {
      const problem = distractorProblem(d, answer, tokens[s.gap - 1], tokens[s.gap + 1], pairs, taught);
      if (problem) errors.push(`${unitId}: sentence ${i} distractor "${d}" ${problem}`);
    }
    if (pos) errors.push(...classProblems(`${unitId}: sentence ${i}`, answer, s.distractors, pos));
    const tell = sharedTell(answer, s.distractors);
    if (tell) errors.push(`${unitId}: sentence ${i} distractors both end in "-${tell}" and the answer does not (pick by shape, no reading)`);
  });
  return [...errors, ...checkVariety(unitId, sentences)];
}

function classProblems(label: string, answer: string, distractors: readonly string[], pos: PosLookup): string[] {
  const answerClass = pos[answer];
  if (!answerClass) return [`${label} answer "${answer}" has no part of speech`];
  return distractors.flatMap((d) => {
    const cls = pos[d];
    if (!cls) return [`${label} distractor "${d}" has no part of speech`];
    return cls === answerClass ? [`${label} distractor "${d}" is a ${cls} like the answer "${answer}" (it could fit the slot)`] : [];
  });
}

/** Varied distractors: no pair twice in a unit and no word in more than two rounds, so no rule like "never frozen" solves it. */
function checkVariety(unitId: string, sentences: readonly Sentence[]): string[] {
  const errors: string[] = [];
  const pairSeen = new Set<string>();
  const uses = new Map<string, number>();
  for (const s of sentences) {
    if (s.gap === undefined || !s.distractors) continue;
    const pair = [...s.distractors].sort().join('+');
    if (pairSeen.has(pair)) errors.push(`${unitId}: distractor pair "${pair}" is used twice`);
    pairSeen.add(pair);
    for (const d of s.distractors) uses.set(d, (uses.get(d) ?? 0) + 1);
  }
  for (const [d, n] of uses) if (n > 2) errors.push(`${unitId}: distractor "${d}" is used in ${n} rounds (at most 2)`);
  return errors;
}

import type { Unit, Word } from '../model/schema';
import type { LessonState } from './lesson';

/** A challenge word has at least this many graphemes: anything shorter is no stretch. */
export const CHALLENGE_MIN_GRAPHEMES = 3;

export interface ChallengeInput {
  /** The unit just finished (resolved for the child's accent). */
  readonly unit: Unit;
  /** Every unit of the same world (resolved the same way). */
  readonly worldUnits: readonly Unit[];
  /** Grapheme ids taught up to and including this unit. */
  readonly taught: readonly string[];
  /** Words the lesson's rounds used (item ids, options, answers); anything that is not a word is ignored. */
  readonly used: readonly string[];
  /** True when a word has a recorded clip: the self-check plays it. */
  readonly hasAudio: (text: string) => boolean;
}

/** Words seen in a lesson's rounds, so the challenge is something new. */
export function lessonWords(lesson: Pick<LessonState, 'warmup' | 'meaning' | 'check'>): readonly string[] {
  const rounds = [...lesson.warmup, ...lesson.meaning, ...lesson.check];
  return [...new Set(rounds.flatMap((r) => [r.itemId.replace(/^w:/, ''), r.answer, ...r.options]))];
}

/** How many of the word's graphemes none of the lesson's words had: the more, the bigger the stretch. */
function novelty(word: Word, usedGraphemes: ReadonlySet<string>): number {
  return word.graphemes.filter((g) => !usedGraphemes.has(g)).length;
}

function best(words: readonly Word[], usedGraphemes: ReadonlySet<string>): Word | undefined {
  // Most new graphemes, then longest, then alphabetical: no randomness, so a unit always gets the same word.
  return [...words].sort((a, b) =>
    novelty(b, usedGraphemes) - novelty(a, usedGraphemes) || b.graphemes.length - a.graphemes.length || a.text.localeCompare(b.text))[0];
}

/**
 * The end-of-lesson stretch word: it uses one of the unit's own sounds and is harder than the lesson was.
 * First choice is one of the unit's own words that the lesson did not use; second is another word of the same world.
 * Either way it uses a focus sound and only sounds taught so far. Undefined when nothing qualifies (the button is then hidden).
 */
export function pickChallengeWord(input: ChallengeInput): Word | undefined {
  const { unit, worldUnits, taught, used, hasAudio } = input;
  const usedSet = new Set(used);
  const focus = new Set(unit.focus);
  const taughtSet = new Set(taught);
  // Every grapheme must be taught by this unit, in both branches: a challenge is a stretch, never an untaught spelling.
  const ok = (w: Word) => !usedSet.has(w.text) && w.graphemes.length >= CHALLENGE_MIN_GRAPHEMES
    && w.graphemes.some((g) => focus.has(g)) && w.graphemes.every((g) => taughtSet.has(g)) && hasAudio(w.text);
  const usedGraphemes = new Set([...unit.words, ...worldUnits.flatMap((u) => u.words)]
    .filter((w) => usedSet.has(w.text)).flatMap((w) => w.graphemes));
  const own = best(unit.words.filter(ok), usedGraphemes);
  if (own) return own;
  const others = worldUnits.flatMap((u) => u.words).filter(ok);
  return best(others, usedGraphemes);
}

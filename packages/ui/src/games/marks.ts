import type { Mark } from '../components/OptionGrid';
import type { Feedback } from './useRoundFlow';

/** Wrong picks stay marked for the round; once the round is won or revealed, the answer is marked too. */
export function marksFor(wrongPicks: ReadonlySet<string>, feedback: Feedback, answer: string): Record<string, Mark> {
  const marks: Record<string, Mark> = {};
  for (const id of wrongPicks) marks[id] = 'wrong';
  if (feedback === 'right' || feedback === 'reveal') marks[answer] = 'answer';
  return marks;
}

/** A class suffix for non-OptionGrid controls: "is-wrong" / "is-answer". */
export const markClass = (mark: Mark | undefined): string => (mark ? `is-${mark}` : '');

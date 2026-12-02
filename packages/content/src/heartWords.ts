export interface HeartWord {
  /** How the word is written for display ("I" is always a capital). */
  readonly shown: string;
  /** Letter positions in `shown` that do not follow the sounds taught so far: the "learn by heart" part. */
  readonly tricky: readonly number[];
}

/**
 * Heart words (spec section 4): decode the regular part, mark the irregular part with a heart.
 * Every heart word listed by a unit must have an entry here (checked in content.test).
 */
export const HEART_WORDS: Readonly<Record<string, HeartWord>> = {
  a: { shown: 'a', tricky: [0] },
  is: { shown: 'is', tricky: [1] },
  the: { shown: 'the', tricky: [2] },
  to: { shown: 'to', tricky: [1] },
  i: { shown: 'I', tricky: [0] },
  no: { shown: 'no', tricky: [1] },
  go: { shown: 'go', tricky: [1] },
  into: { shown: 'into', tricky: [3] },
  he: { shown: 'he', tricky: [1] },
  she: { shown: 'she', tricky: [2] },
  we: { shown: 'we', tricky: [1] },
  me: { shown: 'me', tricky: [1] },
  be: { shown: 'be', tricky: [1] },
  was: { shown: 'was', tricky: [1, 2] },
  my: { shown: 'my', tricky: [1] },
  you: { shown: 'you', tricky: [1, 2] },
};

export const heartShown = (word: string): string => HEART_WORDS[word]?.shown ?? word;

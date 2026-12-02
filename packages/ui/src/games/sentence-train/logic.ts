import { displayTokens, minimalPairs, sentenceAudioKey, type Unit } from '@phonix/core';
import type { GameContext } from '../types';

export interface TrainRound {
  readonly itemId: string;
  readonly sentenceKey: string;
  /** Lower-case tokens for answers and audio. */
  readonly tokens: readonly string[];
  /** The same words as written (capitals and punctuation kept), one per token. */
  readonly shown?: readonly string[];
  readonly gap: number;
  readonly options: readonly string[];
}

export function buildTrainRounds(unit: Unit, ctx: GameContext): TrainRound[] {
  const pool = [...unit.words.map((w) => w.text), ...ctx.knownWords];
  return unit.sentences.flatMap((s, i) => {
    const words = displayTokens(s.text);
    const tokens = words.map((w) => w.token);
    if (s.gap === undefined || s.gap >= tokens.length) return [];
    const answer = tokens[s.gap] as string;
    // Authored distractors are checked by the validator never to fit the gap (review M6: "robot" was marked wrong).
    const distractors = s.distractors ?? minimalPairs(answer, pool, 2, ctx.rng);
    return [{
      itemId: `s:${unit.id}.${i}`, sentenceKey: sentenceAudioKey(unit.id, i), tokens, shown: words.map((w) => w.shown), gap: s.gap,
      options: ctx.rng.shuffle([answer, ...distractors]),
    }];
  }).slice(0, 5);
}

import { minimalPairs, sentenceAudioKey, tokenize, type Unit } from '@phonix/core';
import type { GameContext } from '../types';

export interface TrainRound {
  readonly itemId: string;
  readonly sentenceKey: string;
  readonly tokens: readonly string[];
  readonly gap: number;
  readonly options: readonly string[];
}

export function buildTrainRounds(unit: Unit, ctx: GameContext): TrainRound[] {
  const pool = [...unit.words.map((w) => w.text), ...ctx.knownWords];
  return unit.sentences.flatMap((s, i) => {
    const tokens = tokenize(s.text);
    if (s.gap === undefined || s.gap >= tokens.length) return [];
    const answer = tokens[s.gap] as string;
    return [{
      itemId: `s:${unit.id}.${i}`, sentenceKey: sentenceAudioKey(unit.id, i), tokens, gap: s.gap,
      options: ctx.rng.shuffle([answer, ...minimalPairs(answer, pool, 2, ctx.rng)]),
    }];
  }).slice(0, 5);
}

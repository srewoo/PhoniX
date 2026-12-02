import { createElement } from 'react';
import { pictureWordPick, type PickRound, type Unit } from '@phonix/core';
import { PickStep } from '../../screens/PickStep';
import { useApp } from '../../state/AppProvider';
import type { GameContext, GameModule, GameProps } from '../types';

export const TALK_DEFAULT_ROUNDS = 6;

/**
 * Rounds for Sound talk (oral blending): the existing blend-by-ear round (the separate sounds are said twice, then three
 * pictures appear; the whole word is said only after the child answers). One round per pictured 3-sound word, never a
 * picture twice. Item ids start `l:` so a listening answer is never counted as a word read or reviewed as a taught word.
 */
export function buildTalkRounds(unit: Unit, ctx: GameContext): PickRound[] {
  const pictures = new Map(unit.words.flatMap((w) => (w.picture ? [[w.text, w.picture] as const] : [])));
  const candidates = unit.words.map((w) => w.text);
  const total = ctx.count ?? TALK_DEFAULT_ROUNDS;
  const rounds: PickRound[] = [];
  for (const word of ctx.rng.shuffle(unit.words)) {
    if (rounds.length >= total) break;
    const round = pictureWordPick(word, candidates, pictures, ctx.rng);
    if (round) rounds.push({ ...round, itemId: `l:blend:${word.text}` });
  }
  return rounds;
}

/** The blend-by-ear step itself (PickStep) does the playing; this only gives it Sound talk's instruction. */
function SoundTalk({ rounds, intro }: GameProps<PickRound>) {
  // "Your turn, say it!" only in the game; the check is quick and moves on.
  const playing = useApp((s) => s.lesson?.step === 'game1');
  return createElement(PickStep, { rounds, instructionKey: 'instruction.sound-talk', intro, sayIt: playing });
}

export const soundTalk: GameModule<PickRound> = { id: 'sound-talk', buildRounds: buildTalkRounds, Component: SoundTalk };

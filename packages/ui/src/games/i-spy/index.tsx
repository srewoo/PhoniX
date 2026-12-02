import { createElement } from 'react';
import { pickHuntRounds, type HuntRound, type Unit } from '@phonix/core';
import { GRAPHEMES, pictureAlternatives } from '@phonix/content';
import { HuntStep } from '../../screens/HuntStep';
import type { GameContext, GameModule, GameProps } from '../types';

export const SPY_DEFAULT_ROUNDS = 6;

/**
 * Rounds for I spy: the sound hunt ("Does it start with ...?") on the easy first sounds the unit lists (s, m, f, sh, l), which
 * are chosen to be easy to hear, not because they were taught. The pictured words are the unit's own (so every clip is
 * already loaded); answers that another name for the picture could flip are left out, as in the sound hunt.
 */
export function buildSpyRounds(unit: Unit, ctx: GameContext): HuntRound[] {
  const pictures = new Map(unit.words.flatMap((w) => (w.picture ? [[w.text, w.picture] as const] : [])));
  return pickHuntRounds({
    unit: { ...unit, focus: unit.listen?.sounds ?? [] }, catalog: GRAPHEMES, pictures, pictureAlts: pictureAlternatives(), rng: ctx.rng,
    max: ctx.count ?? SPY_DEFAULT_ROUNDS,
  });
}

/** The hunt step does the playing; here its answers are logged, so they count in the check. */
function ISpy({ rounds, intro }: GameProps<HuntRound>) {
  return createElement(HuntStep, { rounds, scored: true, instructionKey: 'instruction.i-spy', intro });
}

export const iSpy: GameModule<HuntRound> = { id: 'i-spy', buildRounds: buildSpyRounds, Component: ISpy };

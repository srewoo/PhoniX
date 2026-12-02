import { useCallback, useMemo } from 'react';
import { CHECK_SIZE, createRng, type GameId, type Unit } from '@phonix/core';
import { GRAPHEMES, knownWordsBefore, taughtGraphemesThrough } from '@phonix/content';
import { useApp, useDeps } from '../state/AppProvider';
import { GAMES } from './registry';

/** Rounds in a Listening Land game: a full lesson 6, a short one 4; the check (the same game, scored) is 5. */
export const LISTEN_ROUNDS = 6;
export const LISTEN_ROUNDS_SHORT = 4;

export function GameHost({ gameId, unit, seed }: { readonly gameId: GameId; readonly unit: Unit; readonly seed: number }) {
  const { audio } = useDeps();
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const checking = useApp((s) => s.lesson?.step === 'check');
  const short = useApp((s) => s.lesson?.short === true);
  const count = unit.listen ? (checking ? CHECK_SIZE : short ? LISTEN_ROUNDS_SHORT : LISTEN_ROUNDS) : undefined;
  const answer = useApp((s) => s.answer);
  const advance = useApp((s) => s.advance);
  const module = GAMES[gameId];
  const rounds = useMemo(() => module.buildRounds(unit, {
    unitId: unit.id, catalog: GRAPHEMES, rng: createRng(seed), level,
    taughtGraphemes: taughtGraphemesThrough(unit.id), knownWords: knownWordsBefore(unit.id), ...(count ? { count } : {}),
  }), [module, unit, seed, level, count]);
  const onDone = useCallback(() => void advance(), [advance]);
  return <module.Component rounds={rounds} audio={audio} level={level} focus={unit.focus} intro={checking && unit.listen ? 'instruction.check' : undefined} onAnswer={answer} onDone={onDone} />;
}

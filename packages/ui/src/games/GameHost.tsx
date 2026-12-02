import { useCallback, useMemo } from 'react';
import { createRng, type GameId, type Unit } from '@phonix/core';
import { GRAPHEMES, knownWordsBefore, taughtGraphemesThrough } from '@phonix/content';
import { useApp, useDeps } from '../state/AppProvider';
import { GAMES } from './registry';

export function GameHost({ gameId, unit, seed }: { readonly gameId: GameId; readonly unit: Unit; readonly seed: number }) {
  const { audio } = useDeps();
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const answer = useApp((s) => s.answer);
  const advance = useApp((s) => s.advance);
  const module = GAMES[gameId];
  const rounds = useMemo(() => module.buildRounds(unit, {
    unitId: unit.id, catalog: GRAPHEMES, rng: createRng(seed), level,
    taughtGraphemes: taughtGraphemesThrough(unit.id), knownWords: knownWordsBefore(unit.id),
  }), [module, unit, seed, level]);
  const onDone = useCallback(() => void advance(), [advance]);
  return <module.Component rounds={rounds} audio={audio} level={level} focus={unit.focus} onAnswer={answer} onDone={onDone} />;
}

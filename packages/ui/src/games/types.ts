import type { ComponentType } from 'react';
import type { GameId, GraphemeCatalog, Level, Rng, Unit } from '@phonix/core';
import type { AudioPort } from '../audio/types';

export interface GameContext {
  readonly unitId: string;
  readonly catalog: GraphemeCatalog;
  readonly rng: Rng;
  readonly taughtGraphemes: readonly string[];
  readonly knownWords: readonly string[];
  readonly level: Level;
  /** Listening Land games: how many rounds to build (a short lesson plays fewer; the check always has 5). */
  readonly count?: number;
}

export interface GameProps<R> {
  readonly rounds: readonly R[];
  readonly audio: AudioPort;
  readonly level: Level;
  /** The unit's focus graphemes: games that show a word to read colour these. */
  readonly focus?: readonly string[];
  /** Said once before the first instruction (the check says "Show the owl what you know"). Listening Land games only. */
  readonly intro?: string;
  onAnswer(itemId: string, correct: boolean): void;
  onDone(): void;
}

export interface GameModule<R extends { readonly itemId: string }> {
  readonly id: GameId;
  buildRounds(unit: Unit, ctx: GameContext): R[];
  readonly Component: ComponentType<GameProps<R>>;
}

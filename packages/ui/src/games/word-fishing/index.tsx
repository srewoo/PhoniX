import { useEffect, useRef } from 'react';
import { graphemeAudioKey } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import { GameShell } from '../../components/GameShell';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildFishRounds, isFishCorrect, type FishRound } from './logic';
import '../games.css';

export { buildFishRounds, isFishCorrect };

type Flow = ReturnType<typeof useRoundFlow<FishRound>>;
interface RoundProps { readonly round: FishRound; readonly flow: Flow; readonly props: GameProps<FishRound> }

function FishRoundView({ round, flow, props }: RoundProps) {
  const generation = useRef(0);
  const playing = useRef(false);
  // Unmount (round change, key change) cancels any sound-out in flight.
  useEffect(() => () => { generation.current += 1; playing.current = false; }, []);

  /** Sound it out: plays each grapheme, never the whole word (that would give the answer away). */
  const soundOut = async () => {
    if (playing.current) return;
    playing.current = true;
    const mine = ++generation.current;
    for (const id of round.word.graphemes) {
      const g = GRAPHEMES.get(id);
      if (!g) continue;
      await props.audio.play(graphemeAudioKey(g));
      if (generation.current !== mine) return;
    }
    playing.current = false;
  };
  const locked = flow.feedback === 'right';
  return (
    <>
      <button className="word-card fish" aria-label={`${round.word.text}, tap to sound it out`} onClick={() => void soundOut()}>
        {round.word.text}
      </button>
      <div className="row">
        <button className="tile" disabled={locked} onClick={() => flow.submit(isFishCorrect(round, true))}>Keep it, a real word</button>
        <button className="tile" disabled={locked} onClick={() => flow.submit(isFishCorrect(round, false))}>Let it swim, a silly word</button>
      </div>
    </>
  );
}

function WordFishing(props: GameProps<FishRound>) {
  const flow = useRoundFlow(props);
  if (!flow.round) return null;
  return (
    <GameShell instructionKey="instruction.word-fishing" index={flow.index} total={flow.total} feedback={flow.feedback} audio={props.audio} level={props.level}>
      <FishRoundView key={flow.round.itemId} round={flow.round} flow={flow} props={props} />
    </GameShell>
  );
}

export const wordFishing: GameModule<FishRound> = { id: 'word-fishing', buildRounds: buildFishRounds, Component: WordFishing };

import { useState } from 'react';
import { wordAudioKey } from '@phonix/core';
import { GameShell } from '../../components/GameShell';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildWandRounds, isWandCorrect, type WandRound } from './logic';
import '../games.css';

export { buildWandRounds, isWandCorrect };

type Flow = ReturnType<typeof useRoundFlow<WandRound>>;
interface RoundProps { readonly round: WandRound; readonly flow: Flow; readonly props: GameProps<WandRound> }

function WandRoundView({ round, flow, props }: RoundProps) {
  const [applied, setApplied] = useState(false);
  const targetKey = wordAudioKey(round.target === 'to' ? round.to : round.from);
  const locked = flow.feedback === 'right';

  const toggle = () => {
    const next = !applied;
    setApplied(next);
    void props.audio.play(wordAudioKey(next ? round.to : round.from));
  };

  return (
    <>
      <button className="big-listen" disabled={locked} onClick={() => void props.audio.play(targetKey)}>Hear the word</button>
      <p className="word-card" aria-live="polite">{applied ? round.to : round.from}</p>
      <div className="row">
        <button className="tile" disabled={locked} onClick={toggle} aria-label={applied ? `Take back the ${round.wand}` : `Wave the wand: add ${round.wand}`}>
          {applied ? `Undo ${round.wand}` : `Wand + ${round.wand}`}
        </button>
        <button className="big-listen" disabled={locked} onClick={() => flow.submit(isWandCorrect(round, applied))}>This is the word</button>
      </div>
    </>
  );
}

function MagicWand(props: GameProps<WandRound>) {
  const flow = useRoundFlow(props);
  if (!flow.round) return null;
  const { round } = flow;
  return (
    <GameShell instructionKey="instruction.magic-wand" prompt={wordAudioKey(round.target === 'to' ? round.to : round.from)} index={flow.index} total={flow.total} feedback={flow.feedback} audio={props.audio} level={props.level}>
      <WandRoundView key={round.itemId} round={round} flow={flow} props={props} />
    </GameShell>
  );
}

export const magicWand: GameModule<WandRound> = { id: 'magic-wand', buildRounds: buildWandRounds, Component: MagicWand };

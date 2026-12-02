import { useCallback, useState } from 'react';
import { wordAudioKey } from '@phonix/core';
import { GameShell } from '../../components/GameShell';
import { sayAnswer } from '../reveal';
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
  const locked = flow.feedback === 'right' || flow.feedback === 'reveal';
  // Second miss: the card shows the word the child heard.
  const shown = flow.feedback === 'reveal' ? round.target === 'to' : applied;

  const toggle = () => {
    const next = !applied;
    setApplied(next);
    void props.audio.play(wordAudioKey(next ? round.to : round.from));
  };

  return (
    <>
      <button className="big-listen" disabled={locked} onClick={() => void props.audio.play(targetKey)}>Hear the word</button>
      <p className={`word-card ${flow.feedback === 'reveal' ? 'is-answer' : ''}`} aria-live="polite">{shown ? round.to : round.from}</p>
      <div className="row">
        <button className="tile" disabled={locked} onClick={toggle} aria-label={applied ? `Take back the ${round.wand}` : `Wave the wand: add ${round.wand}`}>
          {applied ? `Undo ${round.wand}` : `Wand + ${round.wand}`}
        </button>
        <button className="big-listen" disabled={locked} onClick={() => flow.submit(isWandCorrect(round, applied))}>This is the word</button>
      </div>
    </>
  );
}

const targetWord = (r: WandRound): string => (r.target === 'to' ? r.to : r.from);

function MagicWand(props: GameProps<WandRound>) {
  const { audio } = props;
  const onWrong = useCallback((r: WandRound) => void audio.play(wordAudioKey(targetWord(r))), [audio]);
  const onReveal = useCallback((r: WandRound) => sayAnswer(audio, { word: targetWord(r) }), [audio]);
  const flow = useRoundFlow(props, { onWrong, onReveal });
  if (!flow.round) return null;
  const { round } = flow;
  return (
    <GameShell instructionKey="instruction.magic-wand" prompt={wordAudioKey(round.target === 'to' ? round.to : round.from)} index={flow.index} total={flow.total} feedback={flow.feedback} audio={props.audio} level={props.level}>
      <WandRoundView key={round.itemId} round={round} flow={flow} props={props} />
    </GameShell>
  );
}

export const magicWand: GameModule<WandRound> = { id: 'magic-wand', buildRounds: buildWandRounds, Component: MagicWand };

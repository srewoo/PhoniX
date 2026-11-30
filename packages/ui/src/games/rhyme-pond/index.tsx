import { wordAudioKey } from '@phonix/core';
import { GameShell } from '../../components/GameShell';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildRhymeRounds, type RhymeRound } from './logic';
import '../games.css';

export { buildRhymeRounds };

function RhymePond(props: GameProps<RhymeRound>) {
  const flow = useRoundFlow(props);
  const round = flow.round;
  if (!round) return null;
  return (
    <GameShell instructionKey="instruction.rhyme-pond" prompt={wordAudioKey(round.prompt)} index={flow.index} total={flow.total} feedback={flow.feedback} audio={props.audio} level={props.level}>
      <button className="word-card" onClick={() => void props.audio.play(wordAudioKey(round.prompt))}>{round.prompt}</button>
      <ul className="pads">
        {round.options.map((o) => (
          <li key={o} className="pad">
            <button className="pad__hear" aria-label={`Hear ${o}`} onClick={() => void props.audio.play(wordAudioKey(o))}>Hear</button>
            <button className="tile" disabled={flow.feedback === 'right'} onClick={() => flow.submit(o === round.answer)}>{o}</button>
          </li>
        ))}
      </ul>
    </GameShell>
  );
}

export const rhymePond: GameModule<RhymeRound> = { id: 'rhyme-pond', buildRounds: buildRhymeRounds, Component: RhymePond };

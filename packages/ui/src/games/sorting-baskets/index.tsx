import { useCallback } from 'react';
import { wordAudioKey } from '@phonix/core';
import { GameShell } from '../../components/GameShell';
import { Grapheme, graphemeLabel } from '../../components/GraphemeLabel';
import { marksFor, markClass } from '../marks';
import { sayAnswer } from '../reveal';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildSortRounds, type SortRound } from './logic';
import '../games.css';

export { buildSortRounds };

function SortingBaskets(props: GameProps<SortRound>) {
  const { audio } = props;
  const onWrong = useCallback((r: SortRound) => void audio.play(wordAudioKey(r.text)), [audio]);
  const onReveal = useCallback((r: SortRound) => sayAnswer(audio, { word: r.text }), [audio]);
  const flow = useRoundFlow(props, { onWrong, onReveal });
  const round = flow.round;
  if (!round) return null;
  const marks = marksFor(flow.wrongPicks, flow.feedback, round.answer);
  const locked = flow.feedback === 'right' || flow.feedback === 'reveal';
  return (
    <GameShell instructionKey="instruction.sorting-baskets" prompt={props.level === 'intermediate' ? wordAudioKey(round.text) : undefined} index={flow.index} total={flow.total} feedback={flow.feedback} audio={audio} level={props.level}>
      <button className="word-card" onClick={() => void audio.play(wordAudioKey(round.text))}>{round.text}</button>
      <div className="baskets">
        {round.baskets.map((id) => (
          <button key={id} className={`basket ${markClass(marks[id])}`} aria-label={`Basket ${graphemeLabel(id)}`} disabled={locked || marks[id] === 'wrong'}
            onClick={() => flow.submit(id === round.answer, id)}>
            <Grapheme id={id} />
          </button>
        ))}
      </div>
    </GameShell>
  );
}

export const sortingBaskets: GameModule<SortRound> = { id: 'sorting-baskets', buildRounds: buildSortRounds, Component: SortingBaskets };

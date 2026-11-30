import { wordAudioKey } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import { GameShell } from '../../components/GameShell';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildSortRounds, type SortRound } from './logic';
import '../games.css';

export { buildSortRounds };

function SortingBaskets(props: GameProps<SortRound>) {
  const flow = useRoundFlow(props);
  const round = flow.round;
  if (!round) return null;
  return (
    <GameShell instructionKey="instruction.sorting-baskets" prompt={props.level === 'intermediate' ? wordAudioKey(round.text) : undefined} index={flow.index} total={flow.total} feedback={flow.feedback} audio={props.audio} level={props.level}>
      <button className="word-card" onClick={() => void props.audio.play(wordAudioKey(round.text))}>{round.text}</button>
      <div className="baskets">
        {round.baskets.map((id) => {
          const display = GRAPHEMES.get(id)?.display ?? id;
          return (
            <button key={id} className="basket" aria-label={`Basket ${display.replace('_', ' ')}`} disabled={flow.feedback === 'right'} onClick={() => flow.submit(id === round.answer)}>
              {display.replace('_', ' ')}
            </button>
          );
        })}
      </div>
    </GameShell>
  );
}

export const sortingBaskets: GameModule<SortRound> = { id: 'sorting-baskets', buildRounds: buildSortRounds, Component: SortingBaskets };

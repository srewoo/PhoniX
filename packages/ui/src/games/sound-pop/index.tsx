import type { PickRound } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import { GameShell } from '../../components/GameShell';
import { OptionGrid } from '../../components/OptionGrid';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildSoundPopRounds } from './logic';
import '../games.css';

export { buildSoundPopRounds };

function SoundPop(props: GameProps<PickRound>) {
  const flow = useRoundFlow(props);
  const round = flow.round;
  if (!round) return null;
  return (
    <GameShell instructionKey="instruction.sound-pop" index={flow.index} total={flow.total} feedback={flow.feedback} audio={props.audio} level={props.level} prompt={round.prompt}>
      <button className="big-listen" onClick={() => void props.audio.play(round.prompt)}>Hear the sound</button>
      <OptionGrid variant="bubble" disabled={flow.feedback === 'right'}
        options={round.options.map((id) => ({ id, label: GRAPHEMES.get(id)?.display ?? id }))}
        onPick={(id) => flow.submit(id === round.answer)} />
    </GameShell>
  );
}

export const soundPop: GameModule<PickRound> = { id: 'sound-pop', buildRounds: buildSoundPopRounds, Component: SoundPop };

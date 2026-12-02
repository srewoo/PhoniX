import { useCallback } from 'react';
import type { PickRound } from '@phonix/core';
import { GameShell } from '../../components/GameShell';
import { OptionGrid } from '../../components/OptionGrid';
import { Grapheme, graphemeLabel } from '../../components/GraphemeLabel';
import { marksFor } from '../marks';
import { sayAnswer } from '../reveal';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildSoundPopRounds } from './logic';
import '../games.css';

export { buildSoundPopRounds };

function SoundPop(props: GameProps<PickRound>) {
  const { audio } = props;
  const onWrong = useCallback((r: PickRound) => void audio.play(r.prompt), [audio]);
  const onReveal = useCallback((r: PickRound) => sayAnswer(audio, { sounds: [r.answer] }), [audio]);
  const flow = useRoundFlow(props, { onWrong, onReveal });
  const round = flow.round;
  if (!round) return null;
  const done = flow.feedback === 'right' || flow.feedback === 'reveal';
  return (
    <GameShell instructionKey="instruction.sound-pop" index={flow.index} total={flow.total} feedback={flow.feedback} audio={audio} level={props.level} prompt={round.prompt}>
      <button className="big-listen" onClick={() => void audio.play(round.prompt)}>
        {props.level === 'basic' && <span aria-hidden="true">👂 </span>}Hear the sound
      </button>
      <OptionGrid key={round.itemId} variant="bubble" disabled={done} marks={marksFor(flow.wrongPicks, flow.feedback, round.answer)}
        options={round.options.map((id) => ({ id, label: <Grapheme id={id} />, ariaLabel: graphemeLabel(id) }))}
        onPick={(id) => flow.submit(id === round.answer, id)} />
    </GameShell>
  );
}

export const soundPop: GameModule<PickRound> = { id: 'sound-pop', buildRounds: buildSoundPopRounds, Component: SoundPop };

import { useState } from 'react';
import { graphemeAudioKey, wordAudioKey } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import { GameShell } from '../../components/GameShell';
import { OptionGrid } from '../../components/OptionGrid';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow, type Feedback } from '../useRoundFlow';
import { buildSlideRounds, type SlideRound } from './logic';
import '../games.css';

export { buildSlideRounds };

const shown = (id: string): string => (GRAPHEMES.get(id)?.display ?? id).replace('_', ' ');

interface BodyProps {
  readonly round: SlideRound;
  readonly audio: GameProps<SlideRound>['audio'];
  readonly feedback: Feedback;
  readonly submit: (correct: boolean) => void;
}

/** Keyed by round so tapped/blended state never carries over. */
function SlideBody({ round, audio, feedback, submit }: BodyProps) {
  const [tapped, setTapped] = useState<ReadonlySet<number>>(new Set());
  const [blended, setBlended] = useState(false);
  const tapTile = (i: number, id: string) => {
    const g = GRAPHEMES.get(id);
    if (g) void audio.play(graphemeAudioKey(g));
    setTapped((prev) => new Set(prev).add(i));
  };
  const slide = async () => { await audio.play(wordAudioKey(round.word.text)); setBlended(true); };
  return (
    <>
      <div className="tiles">
        {round.word.graphemes.map((id, i) => (
          <button key={i} className={`tile ${tapped.has(i) ? 'tile--on' : ''}`} aria-label={`Sound ${shown(id)}`} onClick={() => tapTile(i, id)}>
            {shown(id)}
          </button>
        ))}
      </div>
      <button className="big-listen" disabled={tapped.size < round.word.graphemes.length} onClick={() => void slide()}>
        Slide the sounds together
      </button>
      {blended && (
        <OptionGrid disabled={feedback === 'right'}
          options={round.options.map((o) => ({ id: o, label: round.pictures?.[o] ?? o, ariaLabel: o }))}
          onPick={(id) => submit(id === round.word.text)} />
      )}
    </>
  );
}

function SoundSlide(props: GameProps<SlideRound>) {
  const flow = useRoundFlow(props);
  const round = flow.round;
  if (!round) return null;
  return (
    <GameShell instructionKey="instruction.sound-slide" index={flow.index} total={flow.total} feedback={flow.feedback} audio={props.audio} level={props.level}>
      <SlideBody key={round.itemId} round={round} audio={props.audio} feedback={flow.feedback} submit={flow.submit} />
    </GameShell>
  );
}

export const soundSlide: GameModule<SlideRound> = { id: 'sound-slide', buildRounds: buildSlideRounds, Component: SoundSlide };

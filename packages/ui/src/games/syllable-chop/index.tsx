import { Fragment, useCallback, useState } from 'react';
import { wordAudioKey } from '@phonix/core';
import { GameShell } from '../../components/GameShell';
import { sayAnswer } from '../reveal';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildChopRounds, cutsFor, isChopCorrect, type ChopRound } from './logic';
import '../games.css';

export { buildChopRounds, cutsFor, isChopCorrect };

function SyllableChop(props: GameProps<ChopRound>) {
  const { audio } = props;
  const onWrong = useCallback((r: ChopRound) => void audio.play(wordAudioKey(r.text)), [audio]);
  const onReveal = useCallback((r: ChopRound) => sayAnswer(audio, { word: r.text }), [audio]);
  const flow = useRoundFlow(props, { onWrong, onReveal });
  if (!flow.round) return null;
  return (
    <GameShell instructionKey="instruction.syllable-chop" prompt={wordAudioKey(flow.round.text)} index={flow.index} total={flow.total} feedback={flow.feedback} audio={props.audio} level={props.level}>
      <ChopRoundView key={flow.round.itemId} round={flow.round} props={props} flow={flow} />
    </GameShell>
  );
}

interface ViewProps {
  readonly round: ChopRound;
  readonly props: GameProps<ChopRound>;
  readonly flow: ReturnType<typeof useRoundFlow<ChopRound>>;
}

function ChopRoundView({ round, props, flow }: ViewProps) {
  const [chosen, setCuts] = useState<number[]>([]);
  // Second miss: the right chops are shown (review: the split was never shown).
  const cuts = flow.feedback === 'reveal' ? [...round.cuts] : chosen;
  const locked = flow.feedback === 'right' || flow.feedback === 'reveal';
  const letters = round.text.split('');
  const toggle = (at: number) => setCuts((prev) => (prev.includes(at) ? prev.filter((c) => c !== at) : [...prev, at]));
  return (
    <>
      <button className="big-listen" onClick={() => void props.audio.play(wordAudioKey(round.text))}>Hear the word</button>
      <div className="chop">
        {letters.map((ch, i) => (
          <Fragment key={i}>
            {i > 0 && (
              <button className={`chop__gap ${cuts.includes(i) ? 'chop__gap--on' : ''}`} aria-pressed={cuts.includes(i)}
                aria-label={`Chop between ${letters[i - 1]} and ${ch}`} disabled={locked} onClick={() => toggle(i)}>
                {cuts.includes(i) && <span className="chop__scissor" aria-hidden="true">✂</span>}
              </button>
            )}
            <span>{ch}</span>
          </Fragment>
        ))}
      </div>
      <button className="big-listen" disabled={cuts.length === 0 || locked}
        onClick={() => { const ok = isChopCorrect(round, cuts); if (!ok) setCuts([]); flow.submit(ok); }}>Chop it</button>
    </>
  );
}

export const syllableChop: GameModule<ChopRound> = { id: 'syllable-chop', buildRounds: buildChopRounds, Component: SyllableChop };

import { useEffect, useRef, useState } from 'react';
import { graphemeAudioKey, wordAudioKey } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import { GameShell } from '../../components/GameShell';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow, type Feedback } from '../useRoundFlow';
import { buildStonesRounds, isStonesCorrect, type StonesRound } from './logic';
import '../games.css';

export { buildStonesRounds, isStonesCorrect };

interface BodyProps {
  readonly round: StonesRound;
  readonly audio: GameProps<StonesRound>['audio'];
  readonly feedback: Feedback;
  readonly submit: (correct: boolean) => void;
}

/** Keyed by round so hops and reveal state reset cleanly. */
function StonesBody({ round, audio, feedback, submit }: BodyProps) {
  const [hops, setHops] = useState(0);
  const [revealed, setRevealed] = useState(0);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const done = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    if (!isStonesCorrect(round, hops)) {
      setHops(0);
      busyRef.current = false;
      setBusy(false);
      submit(false);
      return;
    }
    for (const id of round.word.graphemes) {
      const g = GRAPHEMES.get(id);
      if (g) await audio.play(graphemeAudioKey(g));
      if (!mounted.current) return;
      setRevealed((n) => n + 1);
    }
    submit(true); // stays busy until the next round remounts this body
  };

  return (
    <>
      <button className="big-listen" disabled={busy} onClick={() => void audio.play(wordAudioKey(round.word.text))}>Hear the word</button>
      <ol className="stones" aria-label={`${hops} hops`}>
        {Array.from({ length: round.stones }, (_, i) => (
          <li key={i} className={`stone ${i < hops ? 'stone--on' : ''}`}>
            {i < revealed ? GRAPHEMES.get(round.word.graphemes[i] as string)?.display : ''}
          </li>
        ))}
      </ol>
      <div className="row">
        <button className="tile" disabled={busy || hops >= round.stones} onClick={() => { audio.sfx('tap'); setHops(hops + 1); }}>Hop</button>
        <button className="tile" disabled={busy} onClick={() => setHops(0)}>Start again</button>
        <button className="big-listen" disabled={busy || hops === 0 || feedback === 'right'} onClick={() => void done()}>That is all the sounds</button>
      </div>
    </>
  );
}

function SteppingStones(props: GameProps<StonesRound>) {
  const flow = useRoundFlow(props);
  const round = flow.round;
  if (!round) return null;
  return (
    <GameShell instructionKey="instruction.stepping-stones" index={flow.index} total={flow.total} feedback={flow.feedback}
      audio={props.audio} level={props.level} prompt={wordAudioKey(round.word.text)}>
      <StonesBody key={round.itemId} round={round} audio={props.audio} feedback={flow.feedback} submit={flow.submit} />
    </GameShell>
  );
}

export const steppingStones: GameModule<StonesRound> = { id: 'stepping-stones', buildRounds: buildStonesRounds, Component: SteppingStones };

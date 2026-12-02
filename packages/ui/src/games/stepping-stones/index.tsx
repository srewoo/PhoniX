import { useCallback, useEffect, useRef, useState } from 'react';
import { graphemeAudioKey, wordAudioKey } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import { GameShell } from '../../components/GameShell';
import { SpeakButton } from '../../components/SpeakButton';
import { Grapheme } from '../../components/GraphemeLabel';
import { sayAnswer } from '../reveal';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow, type Feedback } from '../useRoundFlow';
import { buildStonesRounds, isStonesCorrect, type StonesRound } from './logic';
import '../games.css';

export { buildStonesRounds, isStonesCorrect };

interface BodyProps {
  readonly round: StonesRound;
  readonly audio: GameProps<StonesRound>['audio'];
  readonly level: GameProps<StonesRound>['level'];
  readonly feedback: Feedback;
  readonly submit: (correct: boolean) => void;
}

/** Keyed by round so hops and reveal state reset cleanly. */
function StonesBody({ round, audio, level, feedback, submit }: BodyProps) {
  const [hopCount, setHops] = useState(0);
  const [revealedCount, setRevealed] = useState(0);
  // Second miss: the right number of stones light up with their sounds while the answer is said.
  const showAnswer = feedback === 'reveal';
  const hops = showAnswer ? round.word.graphemes.length : hopCount;
  const revealed = showAnswer ? round.word.graphemes.length : revealedCount;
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
      <button className="big-listen" disabled={busy} onClick={() => void audio.play(wordAudioKey(round.word.text))}>
        {level === 'basic' && <span aria-hidden="true">👂 </span>}Hear the word
      </button>
      <ol className="stones" aria-label={`${hops} hops`}>
        {Array.from({ length: round.stones }, (_, i) => (
          <li key={i} className={`stone ${i < hops ? 'stone--on' : ''}`}>
            {i < revealed ? <Grapheme id={round.word.graphemes[i] as string} /> : ''}
          </li>
        ))}
      </ol>
      <StonesControls audio={audio} level={level} locked={busy || showAnswer} canHop={hops < round.stones} canFinish={hops > 0 && feedback !== 'right'}
        onHop={() => { audio.sfx('tap'); setHops(hops + 1); }} onReset={() => setHops(0)} onFinish={() => void done()} />
    </>
  );
}

interface ControlProps {
  readonly audio: BodyProps['audio'];
  readonly level: BodyProps['level'];
  readonly locked: boolean;
  readonly canHop: boolean;
  readonly canFinish: boolean;
  readonly onHop: () => void;
  readonly onReset: () => void;
  readonly onFinish: () => void;
}

/** Hop / Start again / Done, each with an icon and a spoken label on Basic. */
function StonesControls({ audio, level, locked, canHop, canFinish, onHop, onReset, onFinish }: ControlProps) {
  return (
    <div className="row">
      <SpeakButton className="tile" audio={audio} level={level} icon="👣" speak="instruction.label-hop" disabled={locked || !canHop} onClick={onHop}>Hop</SpeakButton>
      <SpeakButton className="tile" audio={audio} level={level} icon="↺" speak="instruction.label-start-again" disabled={locked} onClick={onReset}>Start again</SpeakButton>
      <SpeakButton className="big-listen" audio={audio} level={level} icon="✋" speak="instruction.label-all-sounds"
        disabled={locked || !canFinish} onClick={onFinish}>That is all the sounds</SpeakButton>
    </div>
  );
}

function SteppingStones(props: GameProps<StonesRound>) {
  const { audio } = props;
  const onWrong = useCallback((r: StonesRound) => void audio.play(wordAudioKey(r.word.text)), [audio]);
  const onReveal = useCallback((r: StonesRound) => sayAnswer(audio, { sounds: r.word.graphemes, word: r.word.text }), [audio]);
  const flow = useRoundFlow(props, { onWrong, onReveal });
  const round = flow.round;
  if (!round) return null;
  return (
    <GameShell instructionKey="instruction.stepping-stones" index={flow.index} total={flow.total} feedback={flow.feedback}
      audio={props.audio} level={props.level} prompt={wordAudioKey(round.word.text)}>
      <StonesBody key={round.itemId} round={round} audio={props.audio} level={props.level} feedback={flow.feedback} submit={flow.submit} />
    </GameShell>
  );
}

export const steppingStones: GameModule<StonesRound> = { id: 'stepping-stones', buildRounds: buildStonesRounds, Component: SteppingStones };

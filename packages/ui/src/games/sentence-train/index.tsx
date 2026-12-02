import { useCallback, useEffect, useRef, useState } from 'react';
import { wordAudioKey } from '@phonix/core';
import { GameShell } from '../../components/GameShell';
import { marksFor, markClass } from '../marks';
import { sayAnswer } from '../reveal';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildTrainRounds, type TrainRound } from './logic';
import '../games.css';

export { buildTrainRounds };

export const GAP_PAUSE_MS = 450;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function SentenceTrain(props: GameProps<TrainRound>) {
  const { audio } = props;
  const onReveal = useCallback((r: TrainRound) => sayAnswer(audio, { word: r.tokens[r.gap], key: r.sentenceKey }), [audio]);
  const onRight = useCallback((r: TrainRound) => void audio.play(r.sentenceKey), [audio]);
  const flow = useRoundFlow(props, { onReveal, onRight });
  if (!flow.round) return null;
  return (
    <GameShell instructionKey="instruction.sentence-train" index={flow.index} total={flow.total} feedback={flow.feedback} audio={props.audio} level={props.level}>
      <TrainRoundView key={flow.round.itemId} round={flow.round} props={props} flow={flow} />
    </GameShell>
  );
}

interface ViewProps {
  readonly round: TrainRound;
  readonly props: GameProps<TrainRound>;
  readonly flow: ReturnType<typeof useRoundFlow<TrainRound>>;
}

/** Reads every word except the gap, which gets a silent pause (never the gap word itself); lights the word being read. */
function useReadAloud(round: TrainRound, audio: GameProps<TrainRound>['audio']) {
  const [lit, setLit] = useState<number | null>(null);
  const run = useRef(0);
  const reading = useRef(false);
  // Cancels any read-aloud still in flight when the round changes or the game unmounts.
  useEffect(() => () => { run.current += 1; }, []);
  const readAloud = async () => {
    if (reading.current) return;
    reading.current = true;
    const token = ++run.current;
    try {
      for (let i = 0; i < round.tokens.length; i++) {
        setLit(i);
        if (i === round.gap) await sleep(GAP_PAUSE_MS);
        else await audio.play(wordAudioKey(round.tokens[i] as string));
        if (run.current !== token) return;
      }
    } catch {
      // Audio failure just stops the reading; nothing is recorded.
    } finally {
      if (run.current === token) setLit(null);
      reading.current = false;
    }
  };
  return { lit, readAloud };
}

function TrainRoundView({ round, props, flow }: ViewProps) {
  const { lit, readAloud } = useReadAloud(round, props.audio);
  const answer = round.tokens[round.gap] as string;
  const marks = marksFor(flow.wrongPicks, flow.feedback, answer);
  const solved = flow.feedback === 'right' || flow.feedback === 'reveal';
  const pick = (word: string) => flow.submit(word === answer, word);
  // Capitals and punctuation stay for display (concepts of print); a capital starting word keeps its capital when filled in.
  const shownAt = (i: number) => round.shown?.[i] ?? round.tokens[i];

  return (
    <>
      <p className="train">
        {round.tokens.map((_, i) => (
          <span key={i} className={`car ${i === round.gap ? 'car--gap' : ''} ${lit === i ? 'car--lit' : ''}`}>
            {i === round.gap ? (solved ? shownAt(i) : '?') : shownAt(i)}
          </span>
        ))}
      </p>
      <button className="big-listen" onClick={() => void readAloud()}>Read it to me</button>
      <div className="row">
        {round.options.map((o) => (
          <button key={o} className={`tile ${markClass(marks[o])}`} disabled={solved || marks[o] === 'wrong'} onClick={() => pick(o)}>{o}</button>
        ))}
      </div>
    </>
  );
}

export const sentenceTrain: GameModule<TrainRound> = { id: 'sentence-train', buildRounds: buildTrainRounds, Component: SentenceTrain };

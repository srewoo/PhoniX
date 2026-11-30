import { useEffect, useRef, useState } from 'react';
import { wordAudioKey } from '@phonix/core';
import { GameShell } from '../../components/GameShell';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildTrainRounds, type TrainRound } from './logic';
import '../games.css';

export { buildTrainRounds };

export const GAP_PAUSE_MS = 450;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function SentenceTrain(props: GameProps<TrainRound>) {
  const flow = useRoundFlow(props);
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

function TrainRoundView({ round, props, flow }: ViewProps) {
  const [lit, setLit] = useState<number | null>(null);

  const run = useRef(0);
  const reading = useRef(false);
  // Cancels any read-aloud still in flight when the round changes or the game unmounts.
  useEffect(() => () => { run.current += 1; }, []);

  /** Reads every word except the gap, which gets a silent pause (never the gap word itself). */
  const readAloud = async () => {
    if (reading.current) return;
    reading.current = true;
    const token = ++run.current;
    try {
      for (let i = 0; i < round.tokens.length; i++) {
        setLit(i);
        if (i === round.gap) await sleep(GAP_PAUSE_MS);
        else await props.audio.play(wordAudioKey(round.tokens[i] as string));
        if (run.current !== token) return;
      }
    } catch {
      // Audio failure just stops the reading; nothing is recorded.
    } finally {
      if (run.current === token) setLit(null);
      reading.current = false;
    }
  };

  const pick = (word: string) => {
    const correct = word === round.tokens[round.gap];
    flow.submit(correct);
    if (correct) void props.audio.play(round.sentenceKey);
  };

  return (
    <>
      <p className="train">
        {round.tokens.map((t, i) => (
          <span key={i} className={`car ${i === round.gap ? 'car--gap' : ''} ${lit === i ? 'car--lit' : ''}`}>
            {i === round.gap ? (flow.feedback === 'right' ? t : '?') : t}
          </span>
        ))}
      </p>
      <button className="big-listen" onClick={() => void readAloud()}>Read it to me</button>
      <div className="row">
        {round.options.map((o) => <button key={o} className="tile" disabled={flow.feedback === 'right'} onClick={() => pick(o)}>{o}</button>)}
      </div>
    </>
  );
}

export const sentenceTrain: GameModule<TrainRound> = { id: 'sentence-train', buildRounds: buildTrainRounds, Component: SentenceTrain };

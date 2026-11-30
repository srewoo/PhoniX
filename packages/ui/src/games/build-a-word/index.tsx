import { useEffect, useRef, useState } from 'react';
import { graphemeAudioKey, wordAudioKey } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import { GameShell } from '../../components/GameShell';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildBuildRounds, isBuildCorrect, type BuildRound } from './logic';
import '../games.css';

export { buildBuildRounds, isBuildCorrect };

const CLEAR_MS = 600;
type Flow = ReturnType<typeof useRoundFlow<BuildRound>>;

/** One display helper for tile text, slot text and aria-labels (a_e reads "a e"). */
const show = (id: string | undefined): string => (id ? (GRAPHEMES.get(id)?.display ?? '').replace('_', ' ') : '');

interface RoundProps { readonly round: BuildRound; readonly flow: Flow; readonly props: GameProps<BuildRound> }

function BuildRoundView({ round, flow, props }: RoundProps) {
  const [used, setUsed] = useState<number[]>([]);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(clearTimer.current), []);
  const locked = flow.feedback === 'right';

  const place = (tileIndex: number) => {
    if (locked || used.length >= round.word.graphemes.length) return;
    clearTimeout(clearTimer.current);
    const g = GRAPHEMES.get(round.tiles[tileIndex] as string);
    if (g) void props.audio.play(graphemeAudioKey(g)); // each sound plays as it lands
    const next = [...used, tileIndex];
    setUsed(next);
    if (next.length < round.word.graphemes.length) return;
    const correct = isBuildCorrect(round, next.map((i) => round.tiles[i] as string), GRAPHEMES);
    flow.submit(correct);
    if (!correct) clearTimer.current = setTimeout(() => setUsed([]), CLEAR_MS);
  };
  const undo = () => { clearTimeout(clearTimer.current); setUsed(used.slice(0, -1)); };

  return (
    <>
      <button className="word-card" aria-label={`Hear the word ${round.word.text}`} onClick={() => void props.audio.play(wordAudioKey(round.word.text))}>
        {round.word.picture ?? 'Listen'}
      </button>
      <div className="slots" aria-label="Sound boxes">
        {round.word.graphemes.map((_, i) => (
          <span key={i} className="slot">{show(used[i] === undefined ? undefined : round.tiles[used[i]])}</span>
        ))}
      </div>
      <div className="tiles">
        {round.tiles.map((id, i) => (
          <button key={i} className="tile" disabled={used.includes(i) || locked} aria-label={`Add ${show(id)}`} onClick={() => place(i)}>
            {show(id)}
          </button>
        ))}
      </div>
      <button className="tile" disabled={used.length === 0 || locked} onClick={undo}>Undo</button>
    </>
  );
}

function BuildAWord(props: GameProps<BuildRound>) {
  const flow = useRoundFlow(props);
  if (!flow.round) return null;
  return (
    <GameShell instructionKey="instruction.build-a-word" prompt={wordAudioKey(flow.round.word.text)} index={flow.index} total={flow.total} feedback={flow.feedback} audio={props.audio} level={props.level}>
      <BuildRoundView key={flow.round.itemId} round={flow.round} flow={flow} props={props} />
    </GameShell>
  );
}

export const buildAWord: GameModule<BuildRound> = { id: 'build-a-word', buildRounds: buildBuildRounds, Component: BuildAWord };

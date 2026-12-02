import { useCallback, useEffect, useRef, useState } from 'react';
import { graphemeAudioKey, letterLayout, wordAudioKey, type LetterCell } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import { GameShell } from '../../components/GameShell';
import { Picture } from '../../components/Picture';
import { LetterRow } from '../../components/LetterRow';
import { SpeakButton } from '../../components/SpeakButton';
import { Grapheme, graphemeLabel } from '../../components/GraphemeLabel';
import { sayAnswer } from '../reveal';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildBuildRounds, isBuildCorrect, type BuildRound } from './logic';
import '../games.css';

export { buildBuildRounds, isBuildCorrect };

const CLEAR_MS = 600;
type Flow = ReturnType<typeof useRoundFlow<BuildRound>>;

const SPLIT = /^([a-z])_e$/;

/** What a box shows: a split digraph's head letter sits in its own box and its e in the box after the consonant. */
function boxText(cell: LetterCell, placed: string | undefined): string {
  if (!placed) return '';
  const display = GRAPHEMES.get(placed)?.display ?? placed;
  const split = SPLIT.exec(display);
  if (cell.part === 'whole') return display;
  if (cell.part === 'split-head') return split ? (split[1] as string) : display;
  return split ? 'e' : '';
}

/** Index of the first box that does not hold the right sound (same look counts as right). */
const firstWrong = (word: readonly string[], chosen: readonly string[]): number =>
  word.findIndex((id, i) => GRAPHEMES.get(id)?.display !== GRAPHEMES.get(chosen[i] ?? '')?.display);

interface RoundProps { readonly round: BuildRound; readonly flow: Flow; readonly props: GameProps<BuildRound> }

function BuildRoundView({ round, flow, props }: RoundProps) {
  const [used, setUsed] = useState<number[]>([]);
  const [wrongAt, setWrongAt] = useState(-1);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(clearTimer.current), []);
  const locked = flow.feedback === 'right' || flow.feedback === 'reveal';
  const target = round.word.graphemes;
  const placed = flow.feedback === 'reveal' ? target : used.map((i) => round.tiles[i] as string);

  const place = (tileIndex: number) => {
    if (locked || used.length >= target.length) return;
    clearTimeout(clearTimer.current);
    setWrongAt(-1);
    const g = GRAPHEMES.get(round.tiles[tileIndex] as string);
    if (g) void props.audio.play(graphemeAudioKey(g)); // each sound plays as it lands
    const next = [...used, tileIndex];
    setUsed(next);
    if (next.length < target.length) return;
    const chosen = next.map((i) => round.tiles[i] as string);
    const correct = isBuildCorrect(round, chosen, GRAPHEMES);
    flow.submit(correct);
    if (!correct) {
      setWrongAt(firstWrong(target, chosen)); // review M1: show which box was wrong
      clearTimer.current = setTimeout(() => setUsed([]), CLEAR_MS);
    }
  };
  const undo = () => { clearTimeout(clearTimer.current); setUsed(used.slice(0, -1)); };
  const cells = letterLayout(target, GRAPHEMES);

  return (
    <>
      <button className="word-card" aria-label={`Hear the word ${round.word.text}`} onClick={() => void props.audio.play(wordAudioKey(round.word.text))}>
        {round.word.picture ? <Picture emoji={round.word.picture} /> : <span aria-hidden="true">👂</span>}
      </button>
      <LetterRow className="slots" label="Sound boxes" cells={cells} render={(cell) => (
        <span className={`slot ${cell.grapheme === wrongAt ? 'slot--wrong' : ''} ${flow.feedback === 'reveal' ? 'slot--answer' : ''}`}>
          {boxText(cell, placed[cell.grapheme])}
        </span>
      )} />
      <div className="tiles">
        {round.tiles.map((id, i) => (
          <button key={i} className="tile" disabled={used.includes(i) || locked} aria-label={`Add ${graphemeLabel(id)}`} onClick={() => place(i)}>
            <Grapheme id={id} />
          </button>
        ))}
      </div>
      <SpeakButton className="tile" audio={props.audio} level={props.level} icon="↩" speak="instruction.label-undo"
        disabled={used.length === 0 || locked} onClick={undo}>Undo</SpeakButton>
    </>
  );
}

function BuildAWord(props: GameProps<BuildRound>) {
  const { audio } = props;
  const onReveal = useCallback((r: BuildRound) => sayAnswer(audio, { sounds: r.word.graphemes, word: r.word.text }), [audio]);
  const onWrong = useCallback((r: BuildRound) => void audio.play(wordAudioKey(r.word.text)), [audio]);
  const flow = useRoundFlow(props, { onWrong, onReveal });
  if (!flow.round) return null;
  return (
    <GameShell instructionKey="instruction.build-a-word" prompt={wordAudioKey(flow.round.word.text)} index={flow.index} total={flow.total} feedback={flow.feedback} audio={audio} level={props.level}>
      <BuildRoundView key={flow.round.itemId} round={flow.round} flow={flow} props={props} />
    </GameShell>
  );
}

export const buildAWord: GameModule<BuildRound> = { id: 'build-a-word', buildRounds: buildBuildRounds, Component: BuildAWord };

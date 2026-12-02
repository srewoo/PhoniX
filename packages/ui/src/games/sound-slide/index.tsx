import { useCallback, useState, type ReactNode } from 'react';
import { graphemeAudioKey, letterLayout, wordAudioKey } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import { GameShell } from '../../components/GameShell';
import { Picture } from '../../components/Picture';
import { LetterRow } from '../../components/LetterRow';
import { OptionGrid } from '../../components/OptionGrid';
import { SpeakButton } from '../../components/SpeakButton';
import { graphemeLabel } from '../../components/GraphemeLabel';
import { marksFor } from '../marks';
import { sayAnswer, soundOut } from '../reveal';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow, type Feedback } from '../useRoundFlow';
import { buildSlideRounds, type SlideRound } from './logic';
import '../games.css';

export { buildSlideRounds, type SlideRound };

/** A picture option shows its illustration; an option with no picture shows the word. */
const slideLabel = (emoji: string | undefined, word: string): ReactNode => (emoji ? <Picture emoji={emoji} /> : word);

interface BodyProps {
  readonly round: SlideRound;
  readonly props: GameProps<SlideRound>;
  readonly feedback: Feedback;
  readonly wrongPicks: ReadonlySet<string>;
  readonly submit: (correct: boolean, choice: string) => void;
}

/**
 * The child slides the sounds together one by one (each sound plays as its tile joins). Then the tiles go away and
 * the options appear (pictures on Basic): the word is only ever said after the child answers.
 */
function SlideBody({ round, props, feedback, wrongPicks, submit }: BodyProps) {
  const { audio, level } = props;
  const [joined, setJoined] = useState(0);
  const graphemes = round.word.graphemes;
  const blended = joined >= graphemes.length;
  const join = (i: number) => {
    if (i !== joined) return;
    const g = GRAPHEMES.get(graphemes[i] as string);
    if (g) void audio.play(graphemeAudioKey(g));
    setJoined(i + 1);
  };
  return (
    <>
      {!blended && (
        <LetterRow className="slide" cells={letterLayout(graphemes, GRAPHEMES)} render={(cell) => {
          const state = cell.grapheme < joined ? 'tile--on slide__tile--joined' : cell.grapheme === joined ? 'slide__tile--next' : '';
          if (cell.part === 'split-tail') return <span className={`tile slide__tail ${state}`} aria-hidden="true">{cell.text}</span>;
          const id = graphemes[cell.grapheme] as string;
          return (
            <button className={`tile ${state}`} aria-label={`Sound ${graphemeLabel(id)}`} disabled={cell.grapheme !== joined}
              onClick={() => join(cell.grapheme)}>{cell.text}</button>
          );
        }} />
      )}
      {blended && (
        <>
          <SpeakButton className="big-listen" audio={audio} level={level} icon="🔁" speak="instruction.label-sounds-again"
            onClick={() => void soundOut(audio, graphemes)}>Hear the sounds again</SpeakButton>
          <OptionGrid disabled={feedback === 'right' || feedback === 'reveal'} marks={marksFor(wrongPicks, feedback, round.word.text)}
            options={round.options.map((o) => ({ id: o, label: slideLabel(round.pictures?.[o], o), ariaLabel: o }))}
            onPick={(id) => submit(id === round.word.text, id)} />
        </>
      )}
    </>
  );
}

function SoundSlide(props: GameProps<SlideRound>) {
  const { audio } = props;
  const onWrong = useCallback((r: SlideRound) => void soundOut(audio, r.word.graphemes), [audio]);
  const onReveal = useCallback((r: SlideRound) => sayAnswer(audio, { sounds: r.word.graphemes, word: r.word.text }), [audio]);
  const onRight = useCallback((r: SlideRound) => void audio.play(wordAudioKey(r.word.text)), [audio]);
  const flow = useRoundFlow(props, { onWrong, onReveal, onRight });
  const round = flow.round;
  if (!round) return null;
  return (
    <GameShell instructionKey="instruction.sound-slide" index={flow.index} total={flow.total} feedback={flow.feedback} audio={audio} level={props.level}>
      <SlideBody key={round.itemId} round={round} props={props} feedback={flow.feedback} wrongPicks={flow.wrongPicks} submit={flow.submit} />
    </GameShell>
  );
}

export const soundSlide: GameModule<SlideRound> = { id: 'sound-slide', buildRounds: buildSlideRounds, Component: SoundSlide };

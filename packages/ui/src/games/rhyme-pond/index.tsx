import { useCallback } from 'react';
import { wordAudioKey } from '@phonix/core';
import { GameShell } from '../../components/GameShell';
import { WordWithSoundButtons } from '../../components/SoundButtons';
import { SpokenOptions } from '../../screens/SpokenOptions';
import { marksFor, markClass } from '../marks';
import { sayAnswer } from '../reveal';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildRhymeRounds, type RhymeRound } from './logic';
import '../games.css';

export { buildRhymeRounds };

function RhymePond(props: GameProps<RhymeRound>) {
  const { audio, level } = props;
  const onWrong = useCallback((r: RhymeRound) => void audio.play(wordAudioKey(r.prompt)), [audio]);
  const onReveal = useCallback((r: RhymeRound) => sayAnswer(audio, { word: r.prompt, key: wordAudioKey(r.answer) }), [audio]);
  const flow = useRoundFlow(props, { onWrong, onReveal });
  const round = flow.round;
  if (!round) return null;
  const marks = marksFor(flow.wrongPicks, flow.feedback, round.answer);
  const locked = flow.feedback === 'right' || flow.feedback === 'reveal';
  const pick = (o: string) => flow.submit(o === round.answer, o);
  // Intermediate shows static sound buttons under each word; Advanced reads them plain. Never the focus colour: the game
  // is about the ending, and a coloured tile would give the answer away.
  const shown = (w: string) => (level === 'intermediate' ? <WordWithSoundButtons word={w} /> : w);
  return (
    <GameShell instructionKey="instruction.rhyme-pond" prompt={wordAudioKey(round.prompt)} index={flow.index} total={flow.total} feedback={flow.feedback} audio={audio} level={level}>
      {level === 'basic' ? (
        // Basic: no reading. The prompt is spoken (with an ear to replay it), the choices are spoken shapes + Check.
        <>
          <button className="big-listen" onClick={() => void audio.play(wordAudioKey(round.prompt))}>
            <span aria-hidden="true">👂 </span>Hear the word again
          </button>
          <SpokenOptions key={round.itemId} options={round.options} audio={audio} level={level} marks={marks} disabled={locked} onPick={pick} />
        </>
      ) : (
        <>
          <button className="word-card" onClick={() => void audio.play(wordAudioKey(round.prompt))}>{shown(round.prompt)}</button>
          <ul className="pads">
            {round.options.map((o) => (
              <li key={o} className="pad">
                <button className="pad__hear" aria-label={`Hear ${o}`} onClick={() => void audio.play(wordAudioKey(o))}>Hear</button>
                <button className={`tile ${markClass(marks[o])}`} disabled={locked || marks[o] === 'wrong'} onClick={() => pick(o)}>{shown(o)}</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </GameShell>
  );
}

export const rhymePond: GameModule<RhymeRound> = { id: 'rhyme-pond', buildRounds: buildRhymeRounds, Component: RhymePond };

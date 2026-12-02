import { useCallback } from 'react';
import { wordAudioKey } from '@phonix/core';
import { GameShell } from '../../components/GameShell';
import { Picture } from '../../components/Picture';
import { OptionGrid } from '../../components/OptionGrid';
import { useSayIt } from '../../components/useSayIt';
import { YesNoChoices } from '../../screens/HuntStep';
import { useApp } from '../../state/AppProvider';
import { marksFor } from '../marks';
import { REVEAL_INTRO, sayKeys } from '../reveal';
import type { GameModule, GameProps } from '../types';
import { useRoundFlow } from '../useRoundFlow';
import { buildRhymeTimeRounds, type RhymeRound } from './logic';
import '../../screens/HuntStep.css';
import '../../components/OptionGrid.css';
import '../listening.css';

export { buildRhymeTimeRounds, type RhymeRound };

const VERDICT = (yes: boolean): string => (yes ? 'instruction.rhyme-yes-line' : 'instruction.rhyme-no-line');

/** What is said when a round opens: the question, then the word(s). */
export const rhymePrompt = (r: RhymeRound): string[] =>
  r.kind === 'pair'
    ? ['instruction.rhyme-do-these', wordAudioKey(r.a), wordAudioKey(r.b)]
    : ['instruction.rhyme-which', wordAudioKey(r.target)];

/** A picture you can tap to hear its word (the owl says it; nothing is written). */
function PicButton({ word, picture, onHear, target = false }: { readonly word: string; readonly picture: string; readonly onHear: (w: string) => void; readonly target?: boolean }) {
  return <button type="button" className={`listen__pic ${target ? 'listen__pic--target' : ''}`} aria-label={word} onClick={() => onHear(word)}><Picture emoji={picture} /></button>;
}

function RhymeTime(props: GameProps<RhymeRound>) {
  const { audio, level, intro } = props;
  // The child says the rhyming word only in the game; the check moves on.
  const listening = useApp((s) => s.profile?.grownUpListening === true && s.lesson?.step === 'game1');
  const sayIt = useSayIt(audio, level, listening);
  const hear = useCallback((word: string) => void audio.play(wordAudioKey(word)), [audio]);
  const onWrong = useCallback((r: RhymeRound) => void sayKeys(audio, rhymePrompt(r)), [audio]);
  const onRight = useCallback((r: RhymeRound) => (async () => {
    if (r.kind === 'pair') { await sayKeys(audio, [VERDICT(r.yes)]); return; }
    await sayKeys(audio, [wordAudioKey(r.target), wordAudioKey(r.answer)]);
    await sayIt.run(wordAudioKey(r.answer)); // the child says the rhyming word
  })(), [audio, sayIt]);
  const onReveal = useCallback((r: RhymeRound) => sayKeys(audio, r.kind === 'pair'
    ? [REVEAL_INTRO, wordAudioKey(r.a), wordAudioKey(r.b), VERDICT(r.yes)]
    : [REVEAL_INTRO, wordAudioKey(r.target), wordAudioKey(r.answer)]), [audio]);
  const flow = useRoundFlow(props, { onWrong, onRight, onReveal });
  const round = flow.round;
  if (!round) return null;
  const locked = flow.feedback === 'right' || flow.feedback === 'reveal';
  const answer = round.kind === 'pair' ? (round.yes ? 'yes' : 'no') : round.answer;
  const marks = marksFor(flow.wrongPicks, flow.feedback, answer);
  return (
    <GameShell instructionKey={round.kind === 'pair' ? 'instruction.rhyme-time' : 'instruction.rhyme-time-pick'} intro={intro} prompt={rhymePrompt(round)}
      roundKey={round.itemId} index={flow.index} total={flow.total} feedback={flow.feedback} audio={audio} level={level}>
      {round.kind === 'pair' ? (
        <>
          <div className="listen__pics">
            {[round.a, round.b].map((w) => <PicButton key={w} word={w} picture={round.pictures[w] as string} onHear={hear} />)}
          </div>
          <button className="big-listen" onClick={() => void sayKeys(audio, rhymePrompt(round))}>
            {level === 'basic' && <span aria-hidden="true">👂 </span>}Hear them again
          </button>
          <YesNoChoices audio={audio} level={level} marks={marks} locked={locked} onPick={(id) => flow.submit(id === answer, id)} />
        </>
      ) : (
        <>
          <div className="listen__pics">
            <PicButton word={round.target} picture={round.pictures[round.target] as string} onHear={hear} target />
          </div>
          <button className="big-listen" onClick={() => void sayKeys(audio, rhymePrompt(round))}>
            {level === 'basic' && <span aria-hidden="true">👂 </span>}Hear it again
          </button>
          <div className="listen__choices">
            <OptionGrid disabled={locked} marks={marks} onPick={(id) => flow.submit(id === answer, id)}
              options={round.options.map((w) => ({ id: w, label: <Picture emoji={round.pictures[w] as string} />, ariaLabel: w }))} />
          </div>
        </>
      )}
      {sayIt.turn}
    </GameShell>
  );
}

export const rhymeTime: GameModule<RhymeRound> = { id: 'rhyme-time', buildRounds: buildRhymeTimeRounds, Component: RhymeTime };

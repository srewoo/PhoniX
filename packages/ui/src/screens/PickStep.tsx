import { useCallback } from 'react';
import { graphemeAudioKey, wordAudioKey, type Level, type PickRound } from '@phonix/core';
import type { AudioPort } from '../audio/types';
import type { Mark } from '../components/OptionGrid';
import { GRAPHEMES, heartShown } from '@phonix/content';
import { GameShell } from '../components/GameShell';
import { OptionGrid } from '../components/OptionGrid';
import { RestartCheck } from './RestartCheck';
import { Grapheme, graphemeLabel } from '../components/GraphemeLabel';
import { marksFor } from '../games/marks';
import { REVEAL_INTRO, sayAnswer, sayKeys, soundOut } from '../games/reveal';
import { useRoundFlow } from '../games/useRoundFlow';
import { useApp, useDeps } from '../state/AppProvider';
import { MeaningOptions } from './MeaningOptions';
import { SpokenOptions } from './SpokenOptions';

const label = (r: PickRound, id: string): string => {
  if (r.display === 'picture') return r.pictures?.[id] ?? id;
  return r.itemId.startsWith('h:') ? heartShown(id) : id;
};

/** Grapheme options are drawn (a split digraph as vowel, gap, e) and named by their spoken form. */
const optionOf = (r: PickRound, id: string) => (r.display === 'grapheme'
  ? { id, label: <Grapheme id={id} />, ariaLabel: graphemeLabel(id) }
  : { id, label: label(r, id), ariaLabel: r.display === 'picture' ? id : undefined });

/** What to say on the second miss: a sound is said, a word is sounded out then said. */
export const answerOf = (r: PickRound) =>
  (r.display === 'grapheme' ? { sounds: [r.answer] } : { sounds: r.sounds, word: r.answer });

/** Basic picture and spoken items test blending by ear: they play the separate sounds, never the whole word first. */
const blendsByEar = (r: PickRound): boolean => (r.display === 'picture' || r.display === 'spoken') && (r.sounds?.length ?? 0) > 0;

const phraseOf = (r: PickRound): readonly string[] => r.phrases?.[r.answer]?.keys ?? [];

/** Second miss on a meaning round: say the word, then what it means. */
async function revealMeaning(audio: AudioPort, r: PickRound): Promise<void> {
  if ((await audio.play(REVEAL_INTRO)) === 'interrupted' || (await audio.play(r.prompt)) === 'interrupted') return;
  await sayKeys(audio, phraseOf(r));
}

const promptOf = (r: PickRound): string | readonly string[] => (blendsByEar(r)
  ? (r.sounds ?? []).map((id) => GRAPHEMES.get(id)).filter((g) => g !== undefined).map(graphemeAudioKey)
  : r.prompt);

type ChoiceProps = { readonly round: PickRound; readonly audio: AudioPort; readonly level: Level; readonly marks: Readonly<Record<string, Mark>>;
  readonly disabled: boolean; readonly onPick: (id: string) => void };

/** The options for this kind of round: spoken shapes, meaning phrases, or a grid of sounds, words or pictures. */
function Choices({ round, audio, level, marks, disabled, onPick }: ChoiceProps) {
  if (round.display === 'spoken') return <SpokenOptions options={round.options} audio={audio} level={level} marks={marks} disabled={disabled} onPick={onPick} />;
  if (round.display === 'meaning') return <MeaningOptions round={round} audio={audio} level={level} marks={marks} disabled={disabled} onPick={onPick} />;
  return <OptionGrid variant={round.display === 'grapheme' ? 'bubble' : 'card'} options={round.options.map((id) => optionOf(round, id))}
    marks={marks} onPick={onPick} disabled={disabled} />;
}

interface PickStepProps {
  readonly rounds: readonly PickRound[];
  /** One instruction for every round, or one per round (the warm-up and check say what to do for each kind of round). */
  readonly instructionKey: string | ((round: PickRound) => string);
  /** Said once before the first instruction. */
  readonly intro?: string;
  /** Shows a "start again from the first question" control. */
  readonly onRestart?: () => void;
}

export function PickStep({ rounds, instructionKey, intro, onRestart }: PickStepProps) {
  const { audio } = useDeps();
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const answer = useApp((s) => s.answer);
  const advance = useApp((s) => s.advance);
  const onDone = useCallback(() => void advance(), [advance]);
  // A wrong answer replays the prompt and re-offers the round (spec section 5); blend items replay the sounds.
  const hear = useCallback((r: PickRound) => (blendsByEar(r) ? soundOut(audio, r.sounds ?? []) : audio.play(r.prompt)), [audio]);
  const onWrong = useCallback((r: PickRound) => void hear(r), [hear]);
  const onReveal = useCallback((r: PickRound) => (r.display === 'meaning' ? revealMeaning(audio, r) : sayAnswer(audio, answerOf(r))), [audio]);
  // The whole word is said only once the child has answered.
  const onRight = useCallback((r: PickRound) => {
    if (blendsByEar(r)) void audio.play(wordAudioKey(r.answer));
    if (r.display === 'meaning') void sayKeys(audio, phraseOf(r)); // a right meaning is said back
  }, [audio]);
  const flow = useRoundFlow({ rounds, audio, level, onAnswer: answer, onDone }, { onWrong, onReveal, onRight });
  const round = flow.round;
  if (!round) return null;
  const marks = marksFor(flow.wrongPicks, flow.feedback, round.answer);
  const locked = flow.feedback === 'right' || flow.feedback === 'reveal';
  const pick = (id: string) => flow.submit(id === round.answer, id);
  return (
    <GameShell instructionKey={typeof instructionKey === 'string' ? instructionKey : instructionKey(round)} intro={intro} prompt={promptOf(round)} index={flow.index} total={flow.total} feedback={flow.feedback} audio={audio} level={level}>
      {round.display !== 'meaning' && (
        <button className="big-listen" onClick={() => void hear(round)}>
          {level === 'basic' && <span aria-hidden="true">👂 </span>}{blendsByEar(round) ? 'Hear the sounds again' : 'Hear it again'}
        </button>
      )}
      <Choices key={round.itemId} round={round} audio={audio} level={level} marks={marks} disabled={locked} onPick={pick} />
      {onRestart && <RestartCheck audio={audio} level={level} onRestart={onRestart} />}
    </GameShell>
  );
}

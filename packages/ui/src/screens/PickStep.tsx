import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { wordAudioKey, type Level, type PickRound } from '@phonix/core';
import type { AudioPort } from '../audio/types';
import type { Mark } from '../components/OptionGrid';
import { GRAPHEMES, heartShown } from '@phonix/content';
import { GameShell } from '../components/GameShell';
import { OptionGrid } from '../components/OptionGrid';
import { Picture } from '../components/Picture';
import { RestartCheck } from './RestartCheck';
import { Grapheme, graphemeLabel } from '../components/GraphemeLabel';
import { WordWithSoundButtons } from '../components/SoundButtons';
import { marksFor } from '../games/marks';
import { REVEAL_INTRO, sayAnswer, sayKeys, soundKeys, soundOut } from '../games/reveal';
import { useRoundFlow } from '../games/useRoundFlow';
import { useSayIt } from '../components/useSayIt';
import { useApp, useDeps } from '../state/AppProvider';
import { MeaningOptions } from './MeaningOptions';
import { SpokenOptions } from './SpokenOptions';

const label = (r: PickRound, id: string): ReactNode => {
  if (r.display === 'picture') { const emoji = r.pictures?.[id]; return emoji ? <Picture emoji={emoji} /> : id; }
  return r.itemId.startsWith('h:') ? heartShown(id) : id;
};

/** Grapheme options are drawn (a split digraph as vowel, gap, e) and named by their spoken form. */
const optionOf = (r: PickRound, id: string, level: Level) => {
  if (r.display === 'grapheme') return { id, label: <Grapheme id={id} />, ariaLabel: graphemeLabel(id) };
  // Words to read carry static sound buttons below Advanced (the whole card is the tap target); heart words are not decodable.
  // Never the focus colour: on a choice it can give the answer away (the one coloured card is the new sound).
  if (r.display === 'word' && level !== 'advanced' && !r.itemId.startsWith('h:')) {
    return { id, label: <WordWithSoundButtons word={id} />, ariaLabel: id };
  }
  return { id, label: label(r, id), ariaLabel: r.display === 'picture' ? id : undefined };
};

/** What to say on the second miss: a sound is said, a word is sounded out then said. */
export const answerOf = (r: PickRound) =>
  (r.display === 'grapheme' ? { sounds: [r.answer] } : { sounds: r.sounds, word: r.answer });

/** Basic picture and spoken items test blending by ear: they play the separate sounds, never the whole word first. */
export const blendsByEar = (r: PickRound): boolean => (r.display === 'picture' || r.display === 'spoken') && (r.sounds?.length ?? 0) > 0;

const phraseOf = (r: PickRound): readonly string[] => r.phrases?.[r.answer]?.keys ?? [];

/** Second miss on a meaning round: say the word, then what it means. */
async function revealMeaning(audio: AudioPort, r: PickRound): Promise<void> {
  if ((await audio.play(REVEAL_INTRO)) === 'interrupted' || (await audio.play(r.prompt)) === 'interrupted') return;
  await sayKeys(audio, phraseOf(r));
}

const promptOf = (r: PickRound): string | readonly string[] => (blendsByEar(r) ? soundKeys(r.sounds ?? []) : r.prompt);

type ChoiceProps = { readonly round: PickRound; readonly audio: AudioPort; readonly level: Level; readonly marks: Readonly<Record<string, Mark>>;
  readonly disabled: boolean; readonly onPick: (id: string) => void };

/** The options for this kind of round: spoken shapes, meaning phrases, or a grid of sounds, words or pictures. */
function Choices({ round, audio, level, marks, disabled, onPick }: ChoiceProps) {
  if (round.display === 'spoken') return <SpokenOptions options={round.options} audio={audio} level={level} marks={marks} disabled={disabled} onPick={onPick} />;
  if (round.display === 'meaning') return <MeaningOptions round={round} audio={audio} level={level} marks={marks} disabled={disabled} onPick={onPick} />;
  return <OptionGrid variant={round.display === 'grapheme' ? 'bubble' : 'card'} options={round.options.map((id) => optionOf(round, id, level))}
    marks={marks} onPick={onPick} disabled={disabled} />;
}

/**
 * Keeps the choices' layout (so nothing jumps when they appear) but hides them from sight, taps, keys and screen readers
 * until the sounds have been heard twice.
 */
function HiddenWhile({ hidden, children }: { readonly hidden: boolean; readonly children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (hidden) box.current?.setAttribute('inert', '');
    else box.current?.removeAttribute('inert');
  }, [hidden]);
  return <div ref={box} className={hidden ? 'pick__wait' : 'pick__choices'} aria-hidden={hidden || undefined} data-waiting={hidden || undefined}>{children}</div>;
}

interface PickStepProps {
  readonly rounds: readonly PickRound[];
  /** One instruction for every round, or one per round (the warm-up and check say what to do for each kind of round). */
  readonly instructionKey: string | ((round: PickRound) => string);
  /** Said once before the first instruction. */
  readonly intro?: string;
  /** Shows a "start again from the first question" control. */
  readonly onRestart?: () => void;
  /** Sound talk: after a blended word is said, a grown-up who is listening can offer "Your turn, say it!". */
  readonly sayIt?: boolean;
}

export function PickStep({ rounds, instructionKey, intro, onRestart, sayIt = false }: PickStepProps) {
  const { audio } = useDeps();
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const answer = useApp((s) => s.answer);
  const advance = useApp((s) => s.advance);
  const onDone = useCallback(() => void advance(), [advance]);
  // A wrong answer replays the prompt and re-offers the round (spec section 5); blend items replay the sounds.
  const hear = useCallback((r: PickRound) => (blendsByEar(r) ? soundOut(audio, r.sounds ?? []) : audio.play(r.prompt)), [audio]);
  const onWrong = useCallback((r: PickRound) => void hear(r), [hear]);
  const onReveal = useCallback((r: PickRound) => (r.display === 'meaning' ? revealMeaning(audio, r) : sayAnswer(audio, answerOf(r))), [audio]);
  const listening = useApp((s) => s.profile?.grownUpListening === true);
  const turn = useSayIt(audio, level, sayIt && listening);
  // The whole word is said only once the child has answered; with a grown-up listening the child then says it too.
  const onRight = useCallback((r: PickRound) => {
    if (blendsByEar(r)) {
      if (!sayIt || !listening) { void audio.play(wordAudioKey(r.answer)); return undefined; }
      return (async () => { await audio.play(wordAudioKey(r.answer)); await turn.run(wordAudioKey(r.answer)); })();
    }
    if (r.display === 'meaning') void sayKeys(audio, phraseOf(r)); // a right meaning is said back
    return undefined;
  }, [audio, sayIt, listening, turn]);
  // Blend-by-ear rounds hide their choices until the sounds have played twice (see GameShell `repeatPrompt`).
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const flow = useRoundFlow({ rounds, audio, level, onAnswer: answer, onDone }, { onWrong, onReveal, onRight });
  const round = flow.round;
  if (!round) return null;
  const marks = marksFor(flow.wrongPicks, flow.feedback, round.answer);
  const locked = flow.feedback === 'right' || flow.feedback === 'reveal';
  const pick = (id: string) => flow.submit(id === round.answer, id);
  const ear = blendsByEar(round);
  const waiting = ear && readyFor !== round.itemId;
  return (
    <GameShell instructionKey={typeof instructionKey === 'string' ? instructionKey : instructionKey(round)} intro={intro} prompt={promptOf(round)} repeatPrompt={ear} roundKey={round.itemId} onPrompted={() => setReadyFor(round.itemId)} index={flow.index} total={flow.total} feedback={flow.feedback} audio={audio} level={level}>
      {round.display !== 'meaning' && (
        <button className="big-listen" disabled={waiting} onClick={() => void hear(round)}>
          {level === 'basic' && <span aria-hidden="true">👂 </span>}{blendsByEar(round) ? 'Hear the sounds again' : 'Hear it again'}
        </button>
      )}
      <HiddenWhile hidden={waiting}>
        <Choices key={round.itemId} round={round} audio={audio} level={level} marks={marks} disabled={locked} onPick={pick} />
      </HiddenWhile>
      {turn.turn}
      {onRestart && <RestartCheck audio={audio} level={level} onRestart={onRestart} />}
    </GameShell>
  );
}

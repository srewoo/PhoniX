import { useCallback, useRef } from 'react';
import { wordAudioKey, type HuntRound, type Level } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import type { AudioPort } from '../audio/types';
import { GameShell } from '../components/GameShell';
import { Picture } from '../components/Picture';
import { SpeakButton } from '../components/SpeakButton';
import { marksFor } from '../games/marks';
import { sayKeys, soundKey } from '../games/reveal';
import { useRoundFlow } from '../games/useRoundFlow';
import { useApp, useDeps } from '../state/AppProvider';
import '../components/OptionGrid.css';
import './HuntStep.css';

const compact = (keys: readonly (string | null)[]): string[] => keys.filter((k): k is string => k !== null);

/** "Listen: pig. Does it start with p?" The word comes first so the child has heard it before the question. */
export const huntPrompt = (r: HuntRound): string[] =>
  compact(['instruction.hunt-listen', wordAudioKey(r.word), 'instruction.hunt-does', soundKey(r.sound)]);
/** "pig starts with p": said when the child misses, and after a right "no" (it tells them what the word does start with). */
export const huntAnswer = (r: HuntRound): string[] => compact([wordAudioKey(r.word), 'instruction.hunt-starts', soundKey(r.first)]);

const CHOICES = [
  { id: 'yes', icon: '✓', speak: 'instruction.label-yes', text: 'Yes' },
  { id: 'no', icon: '✗', speak: 'instruction.label-no', text: 'No' },
] as const;

export interface ChoicesProps {
  readonly audio: AudioPort; readonly level: Level;
  readonly marks: ReturnType<typeof marksFor>; readonly locked: boolean; readonly onPick: (id: 'yes' | 'no') => void;
}

/** The Yes and No buttons (icons and spoken labels on Basic); shared with Rhyme time. */
export function YesNoChoices({ audio, level, marks, locked, onPick }: ChoicesProps) {
  return (
    <div className="hunt__choices">
      {CHOICES.map((c) => (
        <SpeakButton key={c.id} audio={audio} level={level} icon={c.icon} speak={c.speak} disabled={locked || marks[c.id] === 'wrong'}
          className={`options__item hunt__btn hunt__btn--${c.id} ${marks[c.id] ? `options__item--${marks[c.id]}` : ''}`}
          onClick={() => onPick(c.id)}>
          {c.text}
        </SpeakButton>
      ))}
    </div>
  );
}

/**
 * "Does it start with ...?": a picture, the word and the sound said aloud, then yes or no. Unscored practice: nothing is
 * logged and the stars are unaffected. A miss (or a right answer after no miss) says what the word really starts with.
 */
interface HuntProps {
  readonly rounds: readonly HuntRound[];
  /** I spy (Listening Land): the answers are logged, so they count when this is the check. Default: unscored practice. */
  readonly scored?: boolean;
  readonly instructionKey?: string;
  /** Said once before the first instruction. */
  readonly intro?: string;
}

export function HuntStep({ rounds, scored = false, instructionKey = 'instruction.hunt', intro }: HuntProps) {
  const { audio } = useDeps();
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const advance = useApp((s) => s.advance);
  const log = useApp((s) => s.answer);
  const onDone = useCallback(() => void advance(), [advance]);
  const missed = useRef<string | null>(null);
  const say = useCallback((r: HuntRound) => sayKeys(audio, huntAnswer(r)), [audio]);
  const onWrong = useCallback((r: HuntRound) => { missed.current = r.itemId; void say(r); }, [say]);
  // A right "yes" would only repeat the question they just heard; a right "no" says what the word does start with, and the
  // next round waits for that line (the returned promise) so it is never cut off.
  const onRight = useCallback((r: HuntRound) => (!r.yes && missed.current !== r.itemId ? say(r) : undefined), [say]);
  // The sound hunt is unscored, so its answers go nowhere; I spy's check logs them.
  const flow = useRoundFlow({ rounds, audio, level, onAnswer: scored ? log : () => undefined, onDone }, { onWrong, onRight });
  const round = flow.round;
  if (!round) return null;
  const answer = round.yes ? 'yes' : 'no';
  const marks = marksFor(flow.wrongPicks, flow.feedback, answer);
  const locked = flow.feedback === 'right' || flow.feedback === 'reveal';
  const sound = GRAPHEMES.get(round.sound)?.display ?? round.sound;
  return (
    <GameShell instructionKey={instructionKey} intro={intro} prompt={huntPrompt(round)} roundKey={round.itemId} index={flow.index} total={flow.total}
      feedback={flow.feedback} audio={audio} level={level}>
      <div className="hunt__picture" role="img" aria-label={round.word}><Picture emoji={round.picture} /></div>
      {level !== 'basic' && <p className="hunt__question">Does <strong>{round.word}</strong> start with <strong>{sound}</strong>?</p>}
      <button className="big-listen" onClick={() => void sayKeys(audio, huntPrompt(round))}>
        {level === 'basic' && <span aria-hidden="true">👂 </span>}Hear it again
      </button>
      <YesNoChoices audio={audio} level={level} marks={marks} locked={locked} onPick={(id) => flow.submit(id === answer, id)} />
    </GameShell>
  );
}

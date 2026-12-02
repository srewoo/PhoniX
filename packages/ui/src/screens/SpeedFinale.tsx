import { useEffect, useMemo, useRef } from 'react';
import { INSTRUCTIONS, PRAISE } from '@phonix/content';
import { Grapheme, graphemeLabel } from '../components/GraphemeLabel';
import { OptionGrid, type Mark } from '../components/OptionGrid';
import { useApp, useDeps } from '../state/AppProvider';
import { buildFinaleRounds, type FinaleRound } from './finaleRounds';
import { type Phase, useFinaleRun } from './useFinaleRun';

const PROMPT: Readonly<Record<Phase, { readonly icon: string; readonly text: string }>> = {
  look: { icon: '👀', text: INSTRUCTIONS['instruction.finale-look'] ?? '' },
  ask: { icon: '❓', text: INSTRUCTIONS['instruction.finale-missing'] ?? '' },
  done: { icon: '✓', text: '' },
};

/** The row of sounds: the covered one keeps its place (a dashed "?" card) so nothing moves, and is revealed when answered. */
function Row({ round, phase }: { readonly round: FinaleRound; readonly phase: Phase }) {
  return (
    <ul className="finale__row" aria-label="Sounds to remember">
      {round.shown.map((id, i) => {
        const covered = i === round.hidden && phase === 'ask';
        return (
          <li key={id} className={`finale__card ${covered ? 'finale__card--covered' : ''} ${i === round.hidden && phase === 'done' ? 'finale__card--reveal' : ''}`}>
            {covered ? <span role="img" aria-label="Hidden sound">?</span> : <Grapheme id={id} />}
          </li>
        );
      })}
    </ul>
  );
}

/** Choices stay in their place but out of sight, taps, keys and screen readers until the row has been covered. */
function Options({ round, phase, picked, onPick }: { readonly round: FinaleRound; readonly phase: Phase; readonly picked: string | null; readonly onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const waiting = phase === 'look';
  useEffect(() => {
    if (waiting) box.current?.setAttribute('inert', ''); else box.current?.removeAttribute('inert');
  }, [waiting]);
  const missing = round.shown[round.hidden] as string;
  const marks: Record<string, Mark> = {};
  if (picked !== null && picked !== missing) marks[picked] = 'wrong';
  if (phase === 'done') marks[missing] = 'answer';
  return (
    <div ref={box} className={waiting ? 'finale__options finale__options--wait' : 'finale__options'} aria-hidden={waiting || undefined}>
      <OptionGrid variant="bubble" disabled={phase !== 'ask'} marks={marks} onPick={onPick}
        options={round.options.map((id) => ({ id, label: <Grapheme id={id} />, ariaLabel: graphemeLabel(id) }))} />
    </div>
  );
}

/** What the status line says: the prompt, then praise for a right pick or the answer for a wrong one. */
function statusText(phase: Phase, round: FinaleRound, picked: string | null, at: number): string {
  if (phase !== 'done') return PROMPT[phase].text;
  const missing = round.shown[round.hidden] as string;
  return picked === missing ? (PRAISE[at % PRAISE.length] ?? '') : `It was ${graphemeLabel(missing)}.`;
}

/**
 * Speed sounds finale: look at four sounds for a few seconds, one is covered, pick which one is missing. Two rounds, then
 * `onDone`. Right: praise and the sound is revealed. Wrong: it is revealed and said. Not scored, nothing is logged.
 */
export function SpeedFinale({ sounds, seed, onDone }: { readonly sounds: readonly string[]; readonly seed: number; readonly onDone: () => void }) {
  const { audio } = useDeps();
  const spoken = useApp((s) => s.profile?.level ?? 'basic') !== 'advanced';
  const rounds = useMemo(() => buildFinaleRounds(sounds, seed), [sounds, seed]);
  const { at, phase, picked, round, pick } = useFinaleRun({ rounds, audio, spoken, onDone });
  if (!round) return null;
  const prompt = PROMPT[phase];
  return (
    <div className="finale">
      <ol className="speed__dots" aria-label={`Round ${at + 1} of ${rounds.length}`}>
        {rounds.map((r, i) => <li key={r.shown.join()} className={i < at ? 'is-done' : i === at ? 'is-now' : ''} />)}
      </ol>
      <Row round={round} phase={phase} />
      <p className="speed__prompt" role="status">
        <span aria-hidden="true">{prompt.icon} </span>{statusText(phase, round, picked, at)}
      </p>
      <Options round={round} phase={phase} picked={picked} onPick={(id) => void pick(id)} />
    </div>
  );
}

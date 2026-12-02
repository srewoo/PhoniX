import { useCallback, useState } from 'react';
import { INSTRUCTIONS } from '@phonix/content';
import { Grapheme } from '../components/GraphemeLabel';
import { SpeakButton } from '../components/SpeakButton';
import { useApp, useDeps } from '../state/AppProvider';
import { SpeedFinale } from './SpeedFinale';
import { FINALE_MIN } from './finaleRounds';
import { useSpeedRun, type SpeedView } from './speedRun';
import './SpeedSounds.css';

const PROMPT: Readonly<Record<'your-turn' | 'listen', { readonly icon: string; readonly text: string }>> = {
  'your-turn': { icon: '🗣️', text: 'Your turn: say it!' },
  listen: { icon: '👂', text: 'Listen' },
};

function Stage({ view }: { readonly view: SpeedView }) {
  if (view.mode === 'faster') return <p className="speed__big speed__big--word" role="status">{INSTRUCTIONS['instruction.speed-faster']}</p>;
  if (view.mode === 'intro' || view.sound === null) {
    return <div className="speed__card speed__card--blank" aria-hidden="true"><span className="speed__speaker">🔊</span></div>;
  }
  const prompt = PROMPT[view.mode];
  return (
    <>
      <div className={`speed__card speed__card--${view.mode}`}><Grapheme id={view.sound} /></div>
      <p className="speed__prompt" role="status"><span aria-hidden="true">{prompt.icon} </span>{prompt.text}</p>
      {/* Countdown: a bar that empties over the pause. With reduced motion it stays still; the prompt text changes instead. */}
      <div className="speed__timer" aria-hidden="true">
        {view.mode === 'your-turn' && <span key={view.step} className="speed__bar" style={{ animationDuration: `${view.pauseMs}ms` }} />}
      </div>
    </>
  );
}

/**
 * Speed sounds: the first lesson step. Each sound is shown big, the child says it, then hears it (no microphone).
 * Not scored and nothing is logged. "Hear it" plays the sound early; "Skip" ends the step at any time.
 *
 * With FINALE_MIN or more sounds the drill ends in a "Which sound is missing?" finale (SpeedFinale); also unscored.
 * "Skip" ends the whole step, drill or finale.
 */
export function SpeedSounds({ sounds }: { readonly sounds: readonly string[] }) {
  const { audio } = useDeps();
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const advance = useApp((s) => s.advance);
  const seed = useApp((s) => s.lesson?.startedAt ?? 0);
  const finish = useCallback(() => { audio.stopVoice(); void advance(); }, [audio, advance]);
  const [stage, setStage] = useState<'drill' | 'finale'>('drill');
  const drilled = useCallback(() => (sounds.length >= FINALE_MIN ? setStage('finale') : finish()), [sounds.length, finish]);
  const { view, hearNow } = useSpeedRun({ audio, sounds, seed, spoken: level !== 'advanced', onDone: drilled });
  const canHear = view.mode === 'your-turn';
  const skip = <SpeakButton className="btn btn--quiet btn--md" audio={audio} level={level} icon="⏭" speak="instruction.label-skip" onClick={finish}>Skip</SpeakButton>;
  if (stage === 'finale') {
    return (
      <section className="speed" aria-label="Speed sounds">
        <SpeedFinale sounds={sounds} seed={seed} onDone={finish} />
        <div className="speed__controls">{skip}</div>
      </section>
    );
  }
  return (
    <section className="speed" aria-label="Speed sounds">
      {level !== 'basic' && <p className="speed__instruction">{INSTRUCTIONS['instruction.speed']}</p>}
      <ol className="speed__dots" aria-label={`Sound ${Math.min(view.index + 1, view.total)} of ${view.total}, round ${view.pass + 1} of 2`}>
        {sounds.map((id, i) => (
          <li key={id} className={view.mode === 'faster' ? (view.pass === 1 ? '' : 'is-done') : i < view.index ? 'is-done' : i === view.index && view.sound ? 'is-now' : ''} />
        ))}
      </ol>
      <div className="speed__stage"><Stage view={view} /></div>
      <div className="speed__controls">
        <SpeakButton className="btn btn--soft btn--lg" audio={audio} level={level} icon="👂" speak="instruction.label-hear-it" disabled={!canHear} onClick={hearNow}>Hear it</SpeakButton>
        {skip}
      </div>
    </section>
  );
}

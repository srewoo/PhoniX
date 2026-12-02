import { useEffect, useMemo, useRef, useState } from 'react';
import { graphemeAudioKey, type Grapheme } from '@phonix/core';
import { strokesFor, type Point } from '@phonix/content';
import { SpeakButton } from '../components/SpeakButton';
import { useApp, useDeps } from '../state/AppProvider';
import { TraceCanvas } from './TraceCanvas';
import { START_TRACE, submitTrail, TRACE_AUDIO_KEYS, TRACE_HINT, type TraceProgress } from './traceLogic';
import { useTraceDemo } from './useTraceDemo';
import './trace.css';

/** How long a missed stroke stays on screen before it clears itself. */
export const TRACE_RESET_MS = 700;

const HINT_TEXT: Readonly<Record<string, string>> = {
  'instruction.trace-hint-start': 'Start at the green dot.',
  'instruction.trace-hint-follow': 'Follow the line. Go slowly.',
  'instruction.trace-hint-more': 'Keep going to the end.',
  'instruction.trace-hint-arrow': 'Follow the arrow.',
};

interface Props { readonly grapheme: Grapheme; readonly letter: string; readonly onClose: () => void }

/**
 * Trace one letter with a finger, mouse or pen. Optional and never scored: a missed stroke only resets itself with a spoken
 * hint, "Show me" demonstrates the order (static with reduced motion), and "Done" is always there, so nobody is stuck.
 */
export function TracePanel({ grapheme, letter, onClose }: Props) {
  const { audio } = useDeps();
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const glyph = useMemo(() => strokesFor(letter), [letter]);
  const heading = useRef<HTMLHeadingElement>(null);
  const [progress, setProgress] = useState<TraceProgress>(START_TRACE);
  const [trail, setTrail] = useState<readonly Point[]>([]);
  const [hint, setHint] = useState('');
  const [run, setRun] = useState(0);
  const demo = useTraceDemo(glyph?.strokes.length ?? 1);
  const reset = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(reset.current), []);
  useEffect(() => {
    // The panel opens below the sound cards: bring it into view (instantly, no animation), then focus its heading.
    heading.current?.scrollIntoView?.({ block: 'center' });
    heading.current?.focus({ preventScroll: true });
    let live = true;
    void (async () => {
      await audio.preload([...TRACE_AUDIO_KEYS, graphemeAudioKey(grapheme)]);
      if (live && level === 'basic') await audio.play('instruction.trace-intro');
    })();
    return () => { live = false; };
  }, [audio, grapheme, level, run]);
  if (!glyph) return null;
  const finished = (): void => {
    audio.sfx('right');
    void (async () => {
      if ((await audio.play('instruction.trace-done')) === 'interrupted') return;
      await audio.play(graphemeAudioKey(grapheme));
    })();
  };
  const gesture = (pts: readonly Point[]): void => {
    const res = submitTrail(glyph, progress, pts);
    if (res.verdict.accepted) {
      setProgress(res.progress); setTrail([]); setHint('');
      if (res.progress.done) finished(); else audio.sfx('right');
      return;
    }
    const key = TRACE_HINT[res.verdict.reason as keyof typeof TRACE_HINT];
    if (!key) return;
    audio.sfx('gentle');
    setHint(HINT_TEXT[key] ?? '');
    void audio.play(key);
    clearTimeout(reset.current);
    reset.current = setTimeout(() => setTrail([]), TRACE_RESET_MS); // the stroke is cleared; the letter's finished strokes stay
  };
  const again = (): void => { setProgress(START_TRACE); setTrail([]); setHint(''); demo.stop(); setRun((n) => n + 1); };
  const showMe = (): void => { setTrail([]); demo.start(); void audio.play('instruction.trace-showme'); };
  const label = `Tracing area for the letter ${letter}. Trace it with a finger, mouse or pen. If you cannot trace, use Show me, or press Done: tracing is optional.`;
  return (
    <section className="trace" role="group" aria-labelledby="trace-title" onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
      <h2 id="trace-title" ref={heading} tabIndex={-1} className="trace__title">Trace the letter {letter}</h2>
      {level !== 'basic' && !progress.done && <p className="trace__hint">Put your finger on the green dot and follow the line. No score, just for fun.</p>}
      <TraceCanvas glyph={glyph} progress={progress} demo={demo} label={label} trail={trail} setTrail={setTrail} onGesture={gesture}
        onBegin={() => { clearTimeout(reset.current); setHint(''); demo.stop(); audio.stopVoice(); }} />
      <p className="trace__msg" role="status" aria-live="polite">
        {progress.done ? 'You wrote it! Lovely writing.' : demo.mode === 'static' ? staticHint(glyph.strokes.length) : hint}
      </p>
      <div className="trace__actions">
        {progress.done
          ? <SpeakButton className="btn btn--soft btn--md" audio={audio} level={level} icon="↺" speak="instruction.label-trace-again" onClick={again}>Trace again</SpeakButton>
          : <SpeakButton className="btn btn--soft btn--md" audio={audio} level={level} icon="👀" speak="instruction.label-show-me" onClick={showMe}>Show me</SpeakButton>}
        <SpeakButton className="btn btn--soft btn--md" audio={audio} level={level} icon="✔️" speak="instruction.label-done" onClick={onClose}>Done</SpeakButton>
      </div>
    </section>
  );
}

/** The reduced-motion "Show me" caption: stroke order only means something when there is more than one stroke. */
export function staticHint(strokes: number): string {
  return strokes > 1 ? `Write the strokes in order: ${Array.from({ length: strokes }, (_, i) => i + 1).join(', ')}.` : 'Start at the green dot and follow the arrow.';
}

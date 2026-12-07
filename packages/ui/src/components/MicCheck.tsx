import { useEffect, useRef, useState } from 'react';
import { wordAudioKey } from '@phonix/core';
import { SpeakButton } from './SpeakButton';
import { useApp, useDeps } from '../state/AppProvider';
import { globalCtor, langOf, listenForWord } from '../speech/onDeviceRecognition';
import './MicCheck.css';

/** off: listening failed on this device, so the button goes away for this word. */
type Phase = 'idle' | 'listening' | 'heard' | 'again' | 'off';

/** Same word, same praise clip: a small hash picks one of praise.1 to praise.8. */
const praiseKey = (word: string): string => `praise.${1 + ([...word].reduce((n, c) => n + c.charCodeAt(0), 0) % 8)}`;

interface Props { readonly word: string }

/**
 * "Read it to me": an opt-in, on-device check (grown-up turns it on per explorer). Always encouraging, never scored:
 * heard gets praise, anything else gets "Good try!" and the model word. Renders nothing unless the explorer has it on (a
 * grown-up turns it on only after a successful on-device check) and the on-device API exists. It never calls
 * `SpeechRecognition.available()` itself; if listening fails, the button hides.
 */
export function MicCheck({ word }: Props) {
  const { audio } = useDeps();
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const on = useApp((s) => s.profile?.micCheck === true);
  const accent = useApp((s) => s.household.accent);
  const noteSpoken = useApp((s) => s.noteSpoken);
  const [phase, setPhase] = useState<Phase>('idle');
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { setPhase('idle'); }, [word]);
  if (!on || phase === 'off' || globalCtor() === null) return null;

  const start = async () => {
    audio.stopVoice(); // never play a sound while the microphone is open
    setPhase('listening');
    const r = await listenForWord(word, langOf(accent));
    if (!mounted.current) return;
    if ('error' in r) { setPhase('off'); return; } // not available on this device now: hide quietly, nothing counted
    noteSpoken(word, r.heard);
    setPhase(r.heard ? 'heard' : 'again');
    void audio.play(r.heard ? praiseKey(word) : wordAudioKey(word));
  };
  const listening = phase === 'listening';
  return (
    <div className="mic">
      <SpeakButton className={`btn btn--soft btn--lg mic__btn${listening ? ' mic__btn--on' : ''}`} audio={audio} level={level}
        icon="🎤" speak="instruction.say-it" disabled={listening} aria-pressed={listening} onClick={() => void start()}>
        {listening ? 'Listening…' : 'Read it to me'}
      </SpeakButton>
      <p className="mic__result" role="status">
        {phase === 'heard' && `I heard ${word}!`}
        {phase === 'again' && 'Good try! Listen:'}
      </p>
    </div>
  );
}

import { useEffect, useRef, type ReactNode } from 'react';
import type { Level } from '@phonix/core';
import { INSTRUCTIONS, PRAISE } from '@phonix/content';
import type { AudioPort } from '../audio/types';
import type { Feedback } from '../games/useRoundFlow';
import { Owl } from './Owl';
import { useOwlColour } from './owlContext';
import '../games/games.css';
import './GameShell.css';

interface Props {
  readonly instructionKey: string;
  readonly index: number;
  readonly total: number;
  readonly feedback: Feedback;
  readonly audio: AudioPort;
  /**
   * Spec section 3: Basic is audio-first (spoken instruction, no text); Intermediate gets spoken and written
   * instructions; Advanced gets written instructions with audio only on tap.
   */
  readonly level?: Level;
  /** Audio key(s) played after the instruction on mount, and again whenever they change (next round). */
  readonly prompt?: string | readonly string[];
  /** Said once, before the first instruction ("Show the owl what you know."), when instructions are spoken. */
  readonly intro?: string;
  readonly children: ReactNode;
}

/** Non-colour cue per state: a tick for right, an ear for "listen again", eyes for "look, here is the answer". */
const MARK: Readonly<Record<Exclude<Feedback, 'idle'>, string>> = { right: '✓', again: '👂', reveal: '👀' };

function feedbackText(feedback: Feedback, index: number): string {
  if (feedback === 'right') return PRAISE[index % PRAISE.length] ?? '';
  if (feedback === 'again') return 'Listen again and have another go.';
  if (feedback === 'reveal') return 'Here is the answer.';
  return '';
}

export function GameShell({ instructionKey, index, total, feedback, audio, level = 'basic', prompt, intro, children }: Props) {
  const spoken = useRef<string | null>(null);
  const introduced = useRef(false);
  const autoInstruction = level !== 'advanced';
  // A stable string so a new array with the same keys does not replay the prompt.
  const promptKey = typeof prompt === 'string' ? prompt : prompt?.join('|');
  useEffect(() => {
    let live = true;
    const run = async () => {
      if (autoInstruction && intro && !introduced.current) {
        const result = await audio.play(intro);
        if (!live) return;
        introduced.current = true;
        if (result === 'interrupted') return;
      }
      if (autoInstruction && spoken.current !== instructionKey) {
        const result = await audio.play(instructionKey);
        if (!live) return;
        spoken.current = instructionKey;
        // The child tapped something during the instruction; do not talk over the sound they asked for.
        if (result === 'interrupted') return;
      }
      for (const key of promptKey ? promptKey.split('|') : []) {
        if (!live || (await audio.play(key)) === 'interrupted') return;
      }
    };
    void run();
    return () => { live = false; };
  }, [audio, instructionKey, promptKey, autoInstruction, intro]);
  const written = level === 'basic' ? undefined : INSTRUCTIONS[instructionKey];
  const owl = useOwlColour();
  return (
    <section className="shell">
      <div className="shell__bar">
        <button className="shell__help" onClick={() => void audio.play(instructionKey)}>
          {level === 'basic' && <span className="shell__help-icon" aria-hidden="true">🔊</span>}Hear what to do
        </button>
        <ol className="shell__dots" aria-label={`Round ${index + 1} of ${total}`}>
          {Array.from({ length: total }, (_, i) => <li key={i} className={i < index ? 'is-done' : i === index ? 'is-now' : ''} />)}
        </ol>
      </div>
      {written && <p className="shell__instruction">{written}</p>}
      <div className="shell__play">{children}</div>
      <div className={`shell__feedback shell__feedback--${feedback}`} role="status" aria-live="polite">
        {feedback !== 'idle' && (
          <>
            <Owl colour={owl} mood={feedback === 'right' ? 'happy' : 'thinking'} size={64} label="" />
            <span className="shell__mark" aria-hidden="true">{MARK[feedback]}</span>
          </>
        )}
        <span>{feedbackText(feedback, index)}</span>
      </div>
    </section>
  );
}

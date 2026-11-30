import { useEffect, useRef, type ReactNode } from 'react';
import type { Level } from '@phonix/core';
import { INSTRUCTIONS, PRAISE } from '@phonix/content';
import type { AudioPort } from '../audio/types';
import type { Feedback } from '../games/useRoundFlow';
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
  /** Audio key played after the instruction on mount, and again whenever it changes (next round). */
  readonly prompt?: string;
  readonly children: ReactNode;
}

export function GameShell({ instructionKey, index, total, feedback, audio, level = 'basic', prompt, children }: Props) {
  const spoken = useRef<string | null>(null);
  const autoInstruction = level !== 'advanced';
  useEffect(() => {
    let live = true;
    const run = async () => {
      if (autoInstruction && spoken.current !== instructionKey) {
        const result = await audio.play(instructionKey);
        if (!live) return;
        spoken.current = instructionKey;
        // The child tapped something during the instruction; do not talk over the sound they asked for.
        if (result === 'interrupted') return;
      }
      if (prompt) await audio.play(prompt);
    };
    void run();
    return () => { live = false; };
  }, [audio, instructionKey, prompt, autoInstruction]);
  const written = level === 'basic' ? undefined : INSTRUCTIONS[instructionKey];
  return (
    <section className="shell">
      <div className="shell__bar">
        <button className="shell__help" onClick={() => void audio.play(instructionKey)}>Hear what to do</button>
        <ol className="shell__dots" aria-label={`Round ${index + 1} of ${total}`}>
          {Array.from({ length: total }, (_, i) => <li key={i} className={i < index ? 'is-done' : i === index ? 'is-now' : ''} />)}
        </ol>
      </div>
      {written && <p className="shell__instruction">{written}</p>}
      <div className="shell__play">{children}</div>
      <p className={`shell__feedback shell__feedback--${feedback}`} role="status" aria-live="polite">
        {feedback === 'right' ? PRAISE[index % PRAISE.length] : feedback === 'again' ? 'Listen again and have another go.' : ''}
      </p>
    </section>
  );
}

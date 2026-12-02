import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { Level } from '@phonix/core';
import type { AudioPort } from '../audio/types';
import './SpeakButton.css';

/** Set on a button just before moving focus to it from code: it is then focused without saying its label. */
const QUIET = 'quietFocus';

/** Moves focus to the element with this id, without a Basic SpeakButton speaking its label over whatever is playing. */
export function focusQuietly(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.dataset[QUIET] = 'true';
  el.focus();
  delete el.dataset[QUIET]; // focus events run synchronously, so the flag has been seen (or was not needed)
}

/** Press this long to hear what a button does without pressing it. */
export const HOLD_MS = 600;

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  readonly audio: AudioPort;
  readonly level: Level;
  /** Picture shown on Basic so a non-reader can tell controls apart (ear, footprints, undo arrow). */
  readonly icon: string;
  /** Audio key that says the label ("Undo"). */
  readonly speak: string;
  /** Written label: the accessible name, and the visible text for readers. */
  readonly children: ReactNode;
}

/**
 * Voice-first control (spec section 3, Basic: every instruction spoken + icon). On Basic it shows an icon and says its
 * label when it gets keyboard focus or is pressed and held; a plain tap just acts. Above Basic it is a plain button.
 */
export function SpeakButton({ audio, level, icon, speak, children, className = '', onClick, ...rest }: Props) {
  const basic = level === 'basic';
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const pointer = useRef(false);
  useEffect(() => () => clearTimeout(holdTimer.current), []);

  const say = () => { if (basic) void audio.play(speak); };
  return (
    <button type="button" {...rest} className={`${className} ${basic ? 'speak speak--basic' : 'speak'}`}
      onPointerDown={() => {
        pointer.current = true;
        held.current = false;
        clearTimeout(holdTimer.current);
        if (basic) holdTimer.current = setTimeout(() => { held.current = true; say(); }, HOLD_MS);
      }}
      onPointerUp={() => clearTimeout(holdTimer.current)}
      onPointerLeave={() => clearTimeout(holdTimer.current)}
      onFocus={(e) => { if (!pointer.current && e.currentTarget.dataset[QUIET] !== 'true') say(); pointer.current = false; }}
      onBlur={() => { pointer.current = false; }}
      onClick={(e) => {
        if (held.current) { held.current = false; return; } // a long press only explains, it never acts
        onClick?.(e);
      }}>
      {basic && <span className="speak__icon" aria-hidden="true">{icon}</span>}
      <span className="speak__text">{children}</span>
    </button>
  );
}

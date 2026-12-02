import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { wordAudioKey, type Level } from '@phonix/core';
import type { AudioPort } from '../audio/types';
import type { Mark } from '../components/OptionGrid';
import { Owl } from '../components/Owl';
import { useOwlColour } from '../components/owlContext';
import { SpeakButton } from '../components/SpeakButton';
import { markClass } from '../games/marks';

/** A different shape per choice, so a non-reader can tell the choices apart without reading them. */
const SHAPES = ['🟢', '🔷', '🔶', '🟣'];

interface Props {
  readonly options: readonly string[];
  readonly audio: AudioPort;
  readonly level: Level;
  readonly marks: Readonly<Record<string, Mark>>;
  readonly disabled: boolean;
  readonly onPick: (word: string) => void;
}

/** -1 (left) to 1 (right) for the owl to look at choice `index` of `count`. */
const gazeAt = (index: number, count: number): number => (index < 0 || count < 2 ? 0 : (index / (count - 1)) * 2 - 1);

/** The next choice in direction `dir` that can still be picked, wrapping around; `from` when there is none. */
function nextOpen(options: readonly string[], open: (o: string) => boolean, from: number, dir: 1 | -1): number {
  for (let n = 1; n <= options.length; n++) {
    const i = (from + dir * n + options.length * n) % options.length;
    if (open(options[i] as string)) return i;
  }
  return from;
}

/**
 * Audio-first word choices for Basic (no picture), with no memory load: tapping a shape says its word AND selects it
 * (the owl looks at it), tapping another changes the choice, and the big Check button confirms. Arrow keys move the
 * selection, Enter confirms. Only a confirmed choice is an answer, so scoring stays first-confirm.
 */
export function SpokenOptions({ options, audio, level, marks, disabled, onPick }: Props) {
  const [chosen, setChosen] = useState<string | null>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  /** Set on confirm: a missed shape becomes disabled, so focus must move on rather than drop to the page. */
  const refocus = useRef(false);
  const owl = useOwlColour();
  const open = (o: string) => marks[o] !== 'wrong';
  const selected = chosen !== null && open(chosen) ? chosen : null;
  const at = selected === null ? -1 : options.indexOf(selected);

  const choose = (o: string) => { setChosen(o); void audio.play(wordAudioKey(o)); };
  const confirm = () => { if (selected !== null && !disabled) { refocus.current = true; onPick(selected); } };
  const onKey = (e: KeyboardEvent, i: number) => {
    // Enter confirms the selected shape; on a shape that is not selected yet it selects it first.
    if (e.key === 'Enter') { e.preventDefault(); if (selected === options[i]) confirm(); else if (!disabled) choose(options[i] as string); return; }
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (dir === 0 || disabled) return;
    e.preventDefault();
    const next = nextOpen(options, open, i, dir);
    choose(options[next] as string);
    refs.current[next]?.focus();
  };
  const tabStop = at >= 0 ? at : Math.max(0, options.findIndex(open));
  useEffect(() => {
    if (!refocus.current || disabled) return;
    refocus.current = false;
    refs.current[tabStop]?.focus();
  }, [marks, disabled, tabStop]);

  return (
    <div className="spoken">
      <div className="spoken__owl" aria-hidden="true"><Owl colour={owl} mood="idle" size={72} label="" gaze={gazeAt(at, options.length)} /></div>
      <div className="pads" role="radiogroup" aria-label="Choices">
        {options.map((o, i) => (
          <button key={o} ref={(el) => { refs.current[i] = el; }} role="radio" aria-checked={selected === o} aria-label={o}
            tabIndex={i === tabStop ? 0 : -1} className={`options__item shape ${selected === o ? 'shape--on' : ''} ${markClass(marks[o])}`}
            disabled={disabled || !open(o)} onClick={() => choose(o)} onKeyDown={(e) => onKey(e, i)}>
            <span aria-hidden="true">{SHAPES[i % SHAPES.length]}</span>
          </button>
        ))}
      </div>
      <SpeakButton className="btn btn--primary btn--lg spoken__check" audio={audio} level={level} icon="✓" speak="instruction.label-check"
        disabled={disabled || selected === null} onClick={confirm}>Check</SpeakButton>
    </div>
  );
}

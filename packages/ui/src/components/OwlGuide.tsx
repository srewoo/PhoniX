import { useEffect, useRef, useState } from 'react';
import { INSTRUCTIONS } from '@phonix/content';
import { guideBus } from '../state/guideBus';
import { Owl, type OwlMood } from './Owl';
import { TEACHER } from './OwlItems';
import { useOwlColour } from './owlContext';
import './OwlGuide.css';

/** The bubble shows at most this many characters (longer lines are cut at a word and end with an ellipsis). */
export const BUBBLE_MAX = 64;
/** How long the bubble stays after its clip ends, and how long the owl keeps a happy or encouraging face. */
export const BUBBLE_LINGER_MS = 1500;
export const HAPPY_MS = 1400;
export const ENCOURAGE_MS = 1800;
/** A clip that never reports it has ended must not leave the bubble up for ever. */
export const BUBBLE_CAP_MS = 15000;

export function truncateBubble(text: string, max = BUBBLE_MAX): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s.,;:!?]+$/, '')}…`;
}

/**
 * The owl as the child's guide, small, in the lesson header. When an instruction clip plays it shows the line in a short speech
 * bubble; it smiles on a right answer and tilts encouragingly on a gentle "try again", then goes back to neutral. It never
 * blocks anything (no overlay, fixed height, no audio of its own). The bubble text is drawn from a data attribute by CSS and the
 * element is aria-hidden: it is a visual echo of a clip that is already spoken (and, above Basic, written on screen), so a
 * screen reader never announces the same line twice and tests/queries on the page's real text see it once.
 */
export function OwlGuide() {
  const colour = useOwlColour();
  const [line, setLine] = useState<string | null>(null);
  const [reaction, setReaction] = useState<'happy' | 'encourage' | null>(null);
  const sayToken = useRef(0);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  useEffect(() => {
    const later = (fn: () => void, ms: number) => { const t = setTimeout(() => { timers.current.delete(t); fn(); }, ms); timers.current.add(t); return t; };
    const off = guideBus.subscribe((e) => {
      if (e.kind === 'mood') {
        setReaction(e.mood === 'right' ? 'happy' : 'encourage');
        later(() => setReaction(null), e.mood === 'right' ? HAPPY_MS : ENCOURAGE_MS);
        return;
      }
      const token = ++sayToken.current;
      setLine(truncateBubble(INSTRUCTIONS[e.key] ?? ''));
      const hide = () => { if (token === sayToken.current) later(() => { if (token === sayToken.current) setLine(null); }, BUBBLE_LINGER_MS); };
      void e.done.then(hide, hide);
      later(() => { if (token === sayToken.current) setLine(null); }, BUBBLE_CAP_MS);
    });
    const pending = timers.current;
    return () => { off(); pending.forEach(clearTimeout); pending.clear(); };
  }, []);
  const mood: OwlMood = reaction ?? (line ? 'speaking' : 'idle');
  return (
    <div className="guide" data-testid="owl-guide">
      <div className="guide__owl"><Owl colour={colour} mood={mood} size={56} items={TEACHER} label="" /></div>
      <p className={`guide__bubble ${line ? 'is-on' : ''}`} data-testid="owl-bubble" data-text={line ?? ''} aria-hidden="true" />
    </div>
  );
}

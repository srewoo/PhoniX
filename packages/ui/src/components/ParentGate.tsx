import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { createRng } from '@phonix/core';
import { Button } from './Button';
import { GateKeypad } from './GateKeypad';
import { GATE_ANSWER_DIGITS, gateLockedUntil, makeGateQuestion, noteGatePass, noteGateWrong } from './parentGateLogic';
import './ParentGate.css';

const HOLD_MS = 2000;
const FOCUSABLE = 'button:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface Props { readonly onPass: () => void; readonly onCancel: () => void; readonly seed?: number }

/** Escape closes; Tab and Shift+Tab stay inside the dialog. */
function useFocusTrap(root: RefObject<HTMLDivElement>, onCancel: () => void) {
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') { cancelRef.current(); return; }
      if (e.key !== 'Tab' || !root.current) return;
      const items = Array.from(root.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !root.current.contains(active))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !root.current.contains(active))) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [root]);
}

/** Pointer or Space/Enter hold for HOLD_MS. */
function useHold(onHeld: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdKey = useRef<string | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const end = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; holdKey.current = null; };
  const start = () => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(onHeld, HOLD_MS); };
  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat) return;
    e.preventDefault();
    holdKey.current = e.key;
    start();
  };
  const onKeyUp = (e: KeyboardEvent) => { if (e.key === holdKey.current) end(); };
  return { onPointerDown: start, onPointerUp: end, onPointerLeave: end, onPointerCancel: end, onBlur: end, onKeyDown, onKeyUp };
}

/** Re-checks the session-wide lock and clears it in this dialog when the minute is up. */
function useLock(): [number, (until: number) => void] {
  const [lockedUntil, setLockedUntil] = useState(() => gateLockedUntil(Date.now()));
  useEffect(() => {
    if (!lockedUntil) return;
    const t = setTimeout(() => setLockedUntil(gateLockedUntil(Date.now())), Math.max(0, lockedUntil - Date.now()) + 50);
    return () => clearTimeout(t);
  }, [lockedUntil]);
  return [lockedUntil, setLockedUntil];
}

/** Digits and Backspace from a physical keyboard, while the keypad is showing. */
function useDigitKeys(active: boolean, onDigit: (d: string) => void, onDelete: () => void) {
  const handlers = useRef({ onDigit, onDelete });
  handlers.current = { onDigit, onDelete };
  useEffect(() => {
    if (!active) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); handlers.current.onDigit(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); handlers.current.onDelete(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);
}

export function ParentGate({ onPass, onCancel, seed }: Props) {
  const [rng] = useState(() => createRng(seed ?? Date.now()));
  const [q, setQ] = useState(() => makeGateQuestion(rng));
  const [held, setHeld] = useState(false);
  const [entered, setEntered] = useState('');
  const [wrong, setWrong] = useState(false);
  const [lockedUntil, setLockedUntil] = useLock();
  const root = useRef<HTMLDivElement>(null);
  const holdBtn = useRef<HTMLButtonElement>(null);
  const question = useRef<HTMLParagraphElement>(null);
  const lockNote = useRef<HTMLParagraphElement>(null);
  const hold = useHold(() => setHeld(true));
  useFocusTrap(root, onCancel);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => { previous?.focus(); };
  }, []);
  useEffect(() => {
    (lockedUntil ? lockNote : held ? question : holdBtn).current?.focus();
  }, [held, lockedUntil]);

  const check = (answer: string) => {
    setEntered('');
    if (Number(answer) === q.answer) { noteGatePass(); onPass(); return; }
    // A wrong answer starts over with a new question and a new hold; 3 in a row lock the gate.
    setWrong(true);
    setHeld(false);
    setQ(makeGateQuestion(rng, q.answer));
    setLockedUntil(noteGateWrong(Date.now()));
  };
  const onDigit = (d: string) => {
    const next = (entered + d).slice(0, GATE_ANSWER_DIGITS);
    if (next.length === GATE_ANSWER_DIGITS) check(next);
    else setEntered(next);
  };
  const onDelete = () => setEntered((e) => e.slice(0, -1));
  useDigitKeys(held && !lockedUntil, onDigit, onDelete);

  return (
    <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title" ref={root}>
      <h2 id="gate-title">For grown-ups</h2>
      {lockedUntil ? (
        <p ref={lockNote} tabIndex={-1} role="status">Let us take a short break. The grown-up check opens again in a minute.</p>
      ) : !held ? (
        <button ref={holdBtn} className="gate__hold" {...hold}>Hold for grown-ups (2 seconds)</button>
      ) : (
        <div>
          <p ref={question} tabIndex={-1}>What is {q.text}?</p>
          <GateKeypad entered={entered} onDigit={onDigit} onDelete={onDelete} />
        </div>
      )}
      {wrong && !lockedUntil && <p role="status">Not quite. Please hold the button again for a new question.</p>}
      <Button variant="quiet" onClick={onCancel}>Back</Button>
    </div>
  );
}

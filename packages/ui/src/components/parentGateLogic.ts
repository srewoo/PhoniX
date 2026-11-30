import type { Rng } from '@phonix/core';

/**
 * Grown-up check: a two-digit answer typed on a keypad, so guessing passes about 1 time in 90.
 * Questions are easy for an adult and hard for a 4 to 7 year old: a 6-9 times table, or a sum of
 * two two-digit numbers that needs carrying (for example 23 plus 19).
 */
export interface GateQuestion { readonly text: string; readonly answer: number }

function timesQuestion(rng: Rng): GateQuestion {
  const a = 6 + rng.int(4);
  const b = 6 + rng.int(4);
  return { text: `${a} times ${b}`, answer: a * b };
}

function carrySum(rng: Rng): GateQuestion {
  const aOnes = 1 + rng.int(9);
  const a = 10 * (1 + rng.int(4)) + aOnes;
  const b = 10 * (1 + rng.int(4)) + (10 - aOnes + rng.int(aOnes));
  return { text: `${a} plus ${b}`, answer: a + b };
}

/** `avoid` keeps a retry from repeating the last answer. */
export function makeGateQuestion(rng: Rng, avoid?: number): GateQuestion {
  for (let tries = 0; ; tries++) {
    const q = rng.int(2) === 0 ? timesQuestion(rng) : carrySum(rng);
    if (q.answer !== avoid || tries >= 8) return q;
  }
}

/** Works out the answer from the question text (used by tests and the e2e helper). */
export function answerOf(text: string): number {
  const [a = 0, b = 0] = (text.match(/\d+/g) ?? []).map(Number);
  return /times/.test(text) ? a * b : a + b;
}

export const GATE_ANSWER_DIGITS = 2;
export const GATE_MAX_WRONG = 3;
export const GATE_LOCK_MS = 60_000;
export const GATE_LOCK_KEY = 'phonix:gate-locked-until';

/** The lock end time lives in localStorage so a reload keeps it; memory is the fallback when storage throws. */
const lockout = { wrongStreak: 0, memoryLockedUntil: 0 };

function readLock(): number {
  try {
    const saved = Number(globalThis.localStorage?.getItem(GATE_LOCK_KEY) ?? 0);
    return Math.max(Number.isFinite(saved) ? saved : 0, lockout.memoryLockedUntil);
  } catch {
    return lockout.memoryLockedUntil;
  }
}

function writeLock(until: number): void {
  lockout.memoryLockedUntil = until;
  try {
    if (until) globalThis.localStorage?.setItem(GATE_LOCK_KEY, String(until));
    else globalThis.localStorage?.removeItem(GATE_LOCK_KEY);
  } catch (error) {
    console.error('PhoniX could not save the grown-up check lock; it lasts until the app closes', error);
  }
}

export function gateLockedUntil(now: number): number {
  const until = readLock();
  return until > now ? until : 0;
}

/** Counts a wrong answer; returns the lock end time when this one triggered the lock, else 0. */
export function noteGateWrong(now: number): number {
  lockout.wrongStreak += 1;
  if (lockout.wrongStreak < GATE_MAX_WRONG) return 0;
  lockout.wrongStreak = 0;
  writeLock(now + GATE_LOCK_MS);
  return now + GATE_LOCK_MS;
}

export function noteGatePass(): void { lockout.wrongStreak = 0; }

export function resetGateLockout(): void { lockout.wrongStreak = 0; writeLock(0); }

import { LISTENING_WORLD_ID, type Profile, type ProfileProgress, type World } from '@phonix/core';

/**
 * done: finished and the way on is open. practise: played, but not passed yet, so this is the one thing to play next and the unit
 * after it waits. next: the one to play now (shown as the big button). open: playable but optional (Listening Land for a child
 * who already has World 1 open, and lessons added to a world the child has already gone past). locked: opens after the one before (finished and, past the mastery gate, passed).
 */
export type NodeState = 'done' | 'practise' | 'next' | 'open' | 'locked';

/** Plays needed before the way opens even without a pass: nobody gets stuck (the product has no fail states). */
export const ATTEMPTS_TO_OPEN = 2;

/** A finished unit opens the way when it was mastered (80%+ on a check) or has been played at least twice. */
export function opensTheWay(result: ProfileProgress['unitResults'][string]): boolean {
  return result.masteredOn !== null || result.attempts >= ATTEMPTS_TO_OPEN;
}

const inListening = (unitId: string): boolean => unitId.startsWith(`w${LISTENING_WORLD_ID}-`);

/**
 * True while World 1 waits for Listening Land: a new Basic explorer (`listeningFirst`) who has neither finished Listening Land nor
 * played any lesson in a later world. Profiles made before Listening Land never have the flag, so World 1 stays open for them.
 * "Skip to letters" clears the flag.
 */
export function lettersGated(profile: Pick<Profile, 'listeningFirst'>, progress: Pick<ProfileProgress, 'unitResults'>, listeningUnitIds: readonly string[]): boolean {
  if (profile.listeningFirst !== true) return false;
  const done = Object.keys(progress.unitResults);
  const finished = listeningUnitIds.length > 0 && listeningUnitIds.every((id) => done.includes(id));
  return !finished && !done.some((id) => !inListening(id));
}

export function nodeStates(worlds: readonly World[], results: ProfileProgress['unitResults'], gated = false): Map<string, NodeState> {
  const states = new Map<string, NodeState>();
  // Listening Land is its own little path: its units unlock one after another, whatever the letters path is doing.
  // Each path stops at the first finished unit that has not opened the way yet, so the next unit waits behind it.
  let listeningNext = false;
  let listeningWaits = false;
  let nextAssigned = false;
  let lettersWait = false;
  const units = worlds.flatMap((w) => w.units);
  // Worlds grow: a lesson added behind a child is offered, but never pulls them back or holds up the lesson they are on.
  const furthest = units.reduce((last, u, i) => (results[u.id] && !inListening(u.id) ? i : last), -1);
  for (const [i, unit] of units.entries()) {
    const result = results[unit.id];
    const listening = inListening(unit.id);
    if (result) {
      const open = opensTheWay(result);
      states.set(unit.id, open ? 'done' : 'practise');
      if (!open && listening) listeningWaits = true;
      if (!open && !listening) lettersWait = true;
    } else if (listening) {
      states.set(unit.id, listeningNext || listeningWaits ? 'locked' : gated ? 'next' : 'open');
      listeningNext = true;
    } else if (i < furthest) {
      states.set(unit.id, 'open');
    } else if (!nextAssigned && !lettersWait) {
      states.set(unit.id, gated && unit.id.startsWith('w1-') ? 'locked' : 'next');
      nextAssigned = true;
    } else states.set(unit.id, 'locked');
  }
  return states;
}

/**
 * The one lesson the map puts first: the child's place on the letters path, or in Listening Land while the letters wait for it.
 * Null when everything at this level has been played.
 */
export function unitToPlay(states: ReadonlyMap<string, NodeState>, gated: boolean): string | null {
  const now = [...states].filter(([, state]) => state === 'next' || state === 'practise').map(([id]) => id);
  return now.find((id) => inListening(id) === gated) ?? now[0] ?? null;
}

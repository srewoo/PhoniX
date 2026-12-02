import { LISTENING_WORLD_ID, type Profile, type ProfileProgress, type World } from '@phonix/core';

/**
 * done: finished. next: the one to play now (shown as the big button). open: playable but optional (Listening Land for a child
 * who already has World 1 open). locked: finish the one before first.
 */
export type NodeState = 'done' | 'next' | 'open' | 'locked';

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
  let listeningNext = false;
  let nextAssigned = false;
  for (const unit of worlds.flatMap((w) => w.units)) {
    if (results[unit.id]) states.set(unit.id, 'done');
    else if (inListening(unit.id)) {
      states.set(unit.id, listeningNext ? 'locked' : gated ? 'next' : 'open');
      listeningNext = true;
    } else if (!nextAssigned) {
      states.set(unit.id, gated && unit.id.startsWith('w1-') ? 'locked' : 'next');
      nextAssigned = true;
    } else states.set(unit.id, 'locked');
  }
  return states;
}

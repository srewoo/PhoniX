import type { ProfileProgress, World } from '@phonix/core';

export type NodeState = 'done' | 'next' | 'locked';

export function nodeStates(worlds: readonly World[], results: ProfileProgress['unitResults']): Map<string, NodeState> {
  const states = new Map<string, NodeState>();
  let nextAssigned = false;
  for (const unit of worlds.flatMap((w) => w.units)) {
    if (results[unit.id]) states.set(unit.id, 'done');
    else if (!nextAssigned) { states.set(unit.id, 'next'); nextAssigned = true; }
    else states.set(unit.id, 'locked');
  }
  return states;
}

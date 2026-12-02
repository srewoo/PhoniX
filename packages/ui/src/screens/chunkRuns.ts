/**
 * One "Read it in chunks" run at a time, across every word on screen. A run that is waiting between chunks has no clip
 * playing, so nothing would cut it off: a newer run (another card) or a tap on any sound button must stop it by name.
 */
let active: (() => void) | null = null;

/** Registers the run that is starting now and stops the one before it. Returns a function that releases the claim. */
export function claimChunkRun(stop: () => void): () => void {
  active?.();
  active = stop;
  return () => { if (active === stop) active = null; };
}

/** Called when something else makes a sound (a tap on a sound button): any run in progress ends quietly, word uncovered. */
export function stopChunkRun(): void {
  const stop = active;
  active = null;
  stop?.();
}

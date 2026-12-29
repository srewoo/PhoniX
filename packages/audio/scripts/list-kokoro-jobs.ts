/// <reference types="node" />
import { allUnits, GRAPHEMES } from '@phonix/content';
import { collectAudioJobs } from './collect-keys';
import { nonsenseIpa } from './nonsense-ipa';

/**
 * Prints every text clip (all but phonemes) as JSON lines {key, text, ipa?} for generate-kokoro.py.
 * `ipa` is given for made-up words, whose sounds come from their graphemes and must not be guessed from spelling.
 */
const nonsense = new Map<string, readonly string[]>(allUnits().flatMap(({ unit }) => unit.nonsense.map((w) => [`word.${w.text}`, w.graphemes] as const)));
const speakable = (graphemes: readonly string[]): boolean => graphemes.every((g) => GRAPHEMES.has(g));
for (const job of collectAudioJobs()) {
  if (job.kind !== 'text') continue;
  const graphemes = nonsense.get(job.key);
  const ipa = graphemes && speakable(graphemes) ? { us: nonsenseIpa(graphemes, 'us'), uk: nonsenseIpa(graphemes, 'uk') } : undefined;
  console.log(JSON.stringify({ key: job.key, text: job.text, ...(ipa ? { ipa } : {}) }));
}

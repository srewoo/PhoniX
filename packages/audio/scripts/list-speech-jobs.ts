/// <reference types="node" />
import { collectAudioJobs } from './collect-keys';

/**
 * Prints every non-word text clip as JSON lines {key, text, kind}, most-heard first: instructions and praise
 * (every lesson), word parts, then sentences and storybook pages. Used by generate-elevenlabs.py --speech.
 */
const ORDER = ['instruction', 'praise', 'morpheme', 'sentence', 'story'] as const;
const jobs = collectAudioJobs().filter((j) => j.kind === 'text' && !j.key.startsWith('word.'));
const rank = (key: string): number => {
  const i = ORDER.indexOf(key.split('.')[0] as (typeof ORDER)[number]);
  if (i < 0) throw new Error(`Unexpected clip kind: ${key}`);
  return i;
};
jobs.sort((a, b) => rank(a.key) - rank(b.key));
for (const j of jobs) console.log(JSON.stringify({ key: j.key, text: j.text, kind: j.key.split('.')[0] }));

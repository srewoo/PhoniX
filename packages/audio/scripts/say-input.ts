import type { AudioJob } from './collect-keys';

export const PHONEME_SCRIPT_HINT =
  'Phoneme clips are never rendered with `say` (it reads phoneme markup aloud as words). ' +
  'Run packages/audio/scripts/generate-phonemes.py instead (see packages/audio/README.md).';

const RATE = { word: '150', long: '160' } as const;

/** Text and speaking rate for macOS `say`. Phoneme jobs are refused: see generate-phonemes.py. */
export function sayInput(job: AudioJob): { input: string; rate: string } {
  if (job.kind === 'phoneme') throw new Error(`${job.key}: ${PHONEME_SCRIPT_HINT}`);
  const text = job.text ?? '';
  return { input: text, rate: text.includes(' ') ? RATE.long : RATE.word };
}

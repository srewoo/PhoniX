import { sentenceAudioKey, storyAudioKey, wordAudioKey } from '@phonix/core';
import { GRAPHEMES, INSTRUCTIONS, PHONEMES, PRAISE, WORLDS } from '@phonix/content';

export interface AudioJob {
  readonly key: string;
  readonly kind: 'phoneme' | 'text';
  readonly text?: string;
  readonly phon?: { readonly us: string; readonly uk: string };
}

function wordTexts(): Set<string> {
  const words = new Set<string>(PHONEMES.map((p) => p.example));
  for (const world of WORLDS) {
    for (const unit of world.units) {
      [...unit.words, ...(unit.uk?.words ?? []), ...unit.nonsense].forEach((w) => {
        words.add(w.text);
        if (w.from) words.add(w.from);
      });
      unit.heartWords.forEach((h) => words.add(h));
    }
  }
  return words;
}

const samePhon = (a: AudioJob, b: AudioJob): boolean => a.phon?.us === b.phon?.us && a.phon?.uk === b.phon?.uk;
const sameJob = (a: AudioJob, b: AudioJob): boolean =>
  a.kind === b.kind && a.text === b.text && samePhon(a, b);

/** Adds a job; an identical duplicate is a no-op, a conflicting one fails loudly. */
export function addJob(jobs: Map<string, AudioJob>, job: AudioJob): void {
  const existing = jobs.get(job.key);
  if (existing && !sameJob(existing, job)) throw new Error(`Audio key collision: ${job.key}`);
  jobs.set(job.key, job);
}

export function collectAudioJobs(): AudioJob[] {
  const jobs = new Map<string, AudioJob>();
  const add = (job: AudioJob) => addJob(jobs, job);
  PHONEMES.forEach((p) => add({ key: `phoneme.${p.id}`, kind: 'phoneme', phon: p.phon }));
  [...GRAPHEMES.values()].filter((g) => g.kind === 'morpheme')
    .forEach((g) => add({ key: `morpheme.${g.id}`, kind: 'text', text: g.say ?? g.display }));
  wordTexts().forEach((text) => add({ key: wordAudioKey(text), kind: 'text', text }));
  for (const world of WORLDS) {
    world.units.forEach((unit) => unit.sentences.forEach((s, i) =>
      add({ key: sentenceAudioKey(unit.id, i), kind: 'text', text: s.text })));
    (world.storybook?.pages ?? []).forEach((page, i) => add({ key: storyAudioKey(world.id, i), kind: 'text', text: page.text }));
  }
  Object.entries(INSTRUCTIONS).forEach(([key, text]) => add({ key, kind: 'text', text }));
  PRAISE.forEach((text, i) => add({ key: `praise.${i + 1}`, kind: 'text', text }));
  return [...jobs.values()].sort((a, b) => a.key.localeCompare(b.key));
}

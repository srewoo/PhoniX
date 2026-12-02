import { describe, expect, it } from 'vitest';
import { wordAudioKey } from '@phonix/core';
import { WORLDS } from '@phonix/content';
import { MANIFEST } from '../src/manifest';
import { addJob, collectAudioJobs, type AudioJob } from './collect-keys';

describe('collectAudioJobs', () => {
  const jobs = collectAudioJobs();
  const keys = new Set(jobs.map((j) => j.key));
  it('builds without key collisions', () => {
    expect(() => collectAudioJobs()).not.toThrow();
  });
  it('includes phonemes, words, instructions and praise', () => {
    for (const key of ['phoneme.s', 'word.sat', 'instruction.sound-pop', 'praise.1']) expect(keys.has(key), key).toBe(true);
  });
  it('phoneme jobs carry phoneme input and no text', () => {
    const job = jobs.find((j) => j.key === 'phoneme.sh');
    expect(job).toMatchObject({ kind: 'phoneme', phon: { us: 'S', uk: 'S' } });
  });
  it('includes a world 1 nonsense word', () => {
    const nonsense = WORLDS.find((w) => w.id === 1)!.units.flatMap((u) => u.nonsense)[0];
    expect(nonsense).toBeDefined();
    expect(keys.has(wordAudioKey(nonsense!.text)), nonsense!.text).toBe(true);
  });
  it('includes the heart word "the"', () => {
    expect(keys.has('word.the')).toBe(true);
  });
  it('includes the first world 1 story page', () => {
    expect(keys.has('story.w1.p0')).toBe(true);
  });
  it('includes the "un" morpheme', () => {
    expect(keys.has('morpheme.un')).toBe(true);
  });
  it('the committed manifest covers every job in both accents (re-run npm run audio:generate after content changes)', () => {
    const missing = jobs.flatMap((j) => (['us', 'uk'] as const)
      .filter((a) => !MANIFEST.clips[j.key]?.[a]).map((a) => `${j.key} (${a})`));
    expect(missing).toEqual([]);
  });
});

describe('addJob', () => {
  const base: AudioJob = { key: 'word.a', kind: 'text', text: 'a' };
  it('throws on a conflicting duplicate key', () => {
    const map = new Map<string, AudioJob>([[base.key, base]]);
    expect(() => addJob(map, { key: 'word.a', kind: 'text', text: 'b' })).toThrow('Audio key collision: word.a');
  });
  it('throws when a phoneme duplicate has different phon', () => {
    const phoneme: AudioJob = { key: 'phoneme.x', kind: 'phoneme', phon: { us: 'S', uk: 'S' } };
    const map = new Map<string, AudioJob>([[phoneme.key, phoneme]]);
    expect(() => addJob(map, { ...phoneme, phon: { us: 'T', uk: 'S' } })).toThrow('Audio key collision: phoneme.x');
  });
  it('accepts an identical duplicate and keeps a single job', () => {
    const map = new Map<string, AudioJob>([[base.key, base]]);
    expect(() => addJob(map, { ...base })).not.toThrow();
    expect(map.size).toBe(1);
  });
});

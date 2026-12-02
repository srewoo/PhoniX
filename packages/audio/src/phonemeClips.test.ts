/// <reference types="node" />
import { statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PHONEMES } from '@phonix/content';
import { isPhonemeKey, MANIFEST } from './manifest';

const AUDIO = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'audio');
const MIN_MS = 120;
const MAX_MS = 1200;
const BYTES_PER_MS = 8; // 64 kbps AAC

const clips = Object.entries(MANIFEST.clips)
  .filter(([key]) => isPhonemeKey(key))
  .flatMap(([key, entry]) => (['us', 'uk'] as const).map((accent) => ({ key, accent, clip: entry[accent] })));

describe('phoneme clips', () => {
  it('cover every phoneme in both accents', () => {
    expect(clips).toHaveLength(PHONEMES.length * 2);
    for (const { key, accent, clip } of clips) expect(clip, `${key} ${accent}`).toBeDefined();
  });

  it('are short, pure sounds: every duration within 120..1200 ms', () => {
    for (const { key, accent, clip } of clips) {
      const ms = clip?.durationMs;
      expect(ms, `${key} ${accent} durationMs`).toBeDefined();
      expect(ms!, `${key} ${accent}`).toBeGreaterThanOrEqual(MIN_MS);
      expect(ms!, `${key} ${accent}`).toBeLessThanOrEqual(MAX_MS);
    }
  });

  it('are not one templated rendering (the old say clips were all ~3 s of command text)', () => {
    const durations = clips.map(({ clip }) => clip?.durationMs ?? 0);
    const counts = new Map<number, number>();
    durations.forEach((ms) => counts.set(ms, (counts.get(ms) ?? 0) + 1));
    expect(counts.size).toBeGreaterThan(10);
    expect(Math.max(...counts.values())).toBeLessThan(durations.length / 2);
  });

  it('draft clips name their generator', () => {
    for (const { key, accent, clip } of clips) {
      if (clip?.status === 'draft') expect(['elevenlabs-draft', 'elevenlabs-cut'], `${key} ${accent}`).toContain(clip.source);
    }
  });

  it('file sizes agree with the recorded durations (catches a stale manifest)', () => {
    for (const { key, accent, clip } of clips) {
      const bytes = statSync(join(AUDIO, clip!.file)).size;
      expect(bytes, `${key} ${accent}`).toBeGreaterThan(500);
      expect(bytes, `${key} ${accent}`).toBeLessThan(clip!.durationMs! * BYTES_PER_MS * 1.6 + 6000);
    }
  });
});

/// <reference types="node" />
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MANIFEST } from './manifest';

const PKG = join(dirname(fileURLToPath(import.meta.url)), '..');
const AUDIO = join(PKG, 'public', 'audio');
const MAX_DEVIATION_DB = 3;
const MAX_ACCENT_GAP_DB = 1.5;
const IMPULSE_MS = 400; // bursts (stops) are peak-capped; see scripts/loudness.py
const PEAK_CAPPED_DB = -4; // an impulse below target LUFS must at least be this close to the ceiling
const MAX_BURST_QUIET_DB = 6; // and no further below target than this
const sha = (file: string): string => createHash('sha256').update(readFileSync(join(AUDIO, file))).digest('hex');

interface Measured {
  readonly lufs: number; readonly tpDb: number; readonly ms: number; readonly bytes: number; readonly sha256?: string;
}
interface Sidecar { readonly targetLufs: number; readonly maxTruePeakDb: number; readonly clips: Record<string, Measured> }

const sidecar = JSON.parse(readFileSync(join(PKG, 'loudness.json'), 'utf8')) as Sidecar;
const entries = Object.values(MANIFEST.clips).flatMap((c) => [c.us, c.uk]).flatMap((e) => (e ? [e] : []));
const normalized = entries.filter((e) => e.status !== 'studio'); // studio recordings are never touched
const measured = (file: string): Measured => {
  const m = sidecar.clips[file];
  if (!m) throw new Error(`${file} has no entry in loudness.json; run scripts/normalize-loudness.py`);
  return m;
};
const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
const accentMean = (accent: string): number =>
  mean(normalized.filter((e) => e.file.startsWith(`${accent}/`)).map((e) => measured(e.file).lufs));

describe('loudness', () => {
  it('has a measurement for every clip, and the files have not changed since', () => {
    expect(Object.keys(sidecar.clips).sort()).toEqual(entries.map((e) => e.file).sort());
    for (const e of entries) {
      const m = measured(e.file);
      expect(statSync(join(AUDIO, e.file)).size, e.file).toBe(m.bytes);
      expect(sha(e.file), `${e.file} changed since it was measured`).toBe(m.sha256);
    }
  });

  it('uses one target for all speech', () => {
    expect(sidecar.targetLufs).toBe(-18);
    expect(sidecar.maxTruePeakDb).toBe(-1.5);
  });

  it('US and UK clips have the same mean loudness within 1.5 dB', () => {
    expect(Math.abs(accentMean('us') - accentMean('uk'))).toBeLessThan(MAX_ACCENT_GAP_DB);
  });

  it('US and UK match within 1.5 dB for every kind of clip, not just overall', () => {
    const kinds = new Set(normalized.map((e) => e.file.split('/')[1]?.split('.')[0] ?? ''));
    for (const kind of kinds) {
      const gap = (accent: string): number => mean(normalized
        .filter((e) => e.file.startsWith(`${accent}/${kind}.`)).map((e) => measured(e.file).lufs));
      expect(Math.abs(gap('us') - gap('uk')), kind).toBeLessThan(MAX_ACCENT_GAP_DB);
    }
  });

  it('no clip deviates more than 3 dB from the target, or peaks above the ceiling', () => {
    for (const e of normalized) {
      const m = measured(e.file);
      expect(m.tpDb, `${e.file} true peak`).toBeLessThanOrEqual(sidecar.maxTruePeakDb);
      const quiet = sidecar.targetLufs - m.lufs; // positive: below target
      const peakCappedBurst = m.ms < IMPULSE_MS && quiet > 0 && quiet <= MAX_BURST_QUIET_DB && m.tpDb >= PEAK_CAPPED_DB;
      if (!peakCappedBurst) expect(Math.abs(quiet), `${e.file} LUFS ${m.lufs}`).toBeLessThanOrEqual(MAX_DEVIATION_DB);
    }
  });
});

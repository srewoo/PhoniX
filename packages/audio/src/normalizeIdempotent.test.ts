/// <reference types="node" />
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'normalize-loudness.py');
const ffmpegOk = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('python3', ['--version']).status === 0;
const root = mkdtempSync(join(tmpdir(), 'phonix-loud-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

// Quiet tone (plain gain), spiky noise (limiter-bound), and a short noise burst (peak-capped).
const SOURCES: Record<string, string> = {
  'word.tone': 'sine=f=300:d=1,volume=-30dB',
  'word.spiky': "aevalsrc='0.02*(2*random(0)-1)+if(lt(t,0.005),0.8,0)':d=1:s=22050",
  'phoneme.burst': "aevalsrc='0.2*(2*random(0)-1)*exp(-t*40)':d=0.15:s=22050",
};

function setup(): void {
  const clips: Record<string, unknown> = {};
  mkdirSync(join(root, 'public', 'audio', 'us'), { recursive: true });
  for (const [key, src] of Object.entries(SOURCES)) {
    const file = `us/${key}.m4a`;
    const args = ['-v', 'error', '-y', '-f', 'lavfi', '-i', src, '-ac', '1', '-ar', '22050', '-c:a', 'aac', '-b:a', '64k',
      join(root, 'public', 'audio', file)];
    expect(spawnSync('ffmpeg', args).status).toBe(0);
    clips[key] = { us: { file, status: 'draft' } };
  }
  writeFileSync(join(root, 'public', 'audio', 'manifest.json'), JSON.stringify({ version: 1, clips }));
}

const run = (...args: string[]) =>
  spawnSync('python3', [SCRIPT, ...args], { env: { ...process.env, PHONIX_AUDIO_PKG: root }, encoding: 'utf8' });
const hashes = (): Record<string, string> =>
  Object.fromEntries(readdirSync(join(root, 'public', 'audio', 'us')).map((f) =>
    [f, createHash('sha256').update(readFileSync(join(root, 'public', 'audio', 'us', f))).digest('hex')]));

describe.skipIf(!ffmpegOk)('normalize-loudness is idempotent', () => {
  it('a second run, and a --force run, change no file bytes and add no gain', () => {
    setup();
    const original = hashes();
    expect(run().status).toBe(0);
    const first = hashes();
    expect(first).not.toEqual(original); // the first run really normalized something
    const sidecar = readFileSync(join(root, 'loudness.json'), 'utf8');
    for (const args of [[], ['--force']]) {
      expect(run(...args).status).toBe(0);
      expect(hashes()).toEqual(first);
    }
    const before = JSON.parse(sidecar).clips['us/word.spiky.m4a'];
    const after = JSON.parse(readFileSync(join(root, 'loudness.json'), 'utf8')).clips['us/word.spiky.m4a'];
    expect(after.gainDb).toBe(before.gainDb);
    expect(after.capped).toBe(before.capped);
    expect(typeof after.capped).toBe('boolean');
  }, 60_000);
});

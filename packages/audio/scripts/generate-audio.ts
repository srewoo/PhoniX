/// <reference types="node" />
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { Accent } from '@phonix/core';
import { ManifestSchema, type Manifest } from '../src/manifest';
import { collectAudioJobs, type AudioJob } from './collect-keys';
import { PHONEME_SCRIPT_HINT, sayInput } from './say-input';

const run = promisify(execFile);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'audio');
const MANIFEST_PATH = join(ROOT, 'manifest.json');
const VOICES: Record<Accent, string> = { us: 'Samantha', uk: 'Daniel' };
const NORMALIZE_SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'normalize-loudness.py');
const FORCE = process.argv.includes('--force');

async function render(job: AudioJob, accent: Accent): Promise<string> {
  const file = `${accent}/${job.key}.m4a`;
  const out = join(ROOT, file);
  const tmp = `${out}.aiff`;
  const { input, rate } = sayInput(job);
  try {
    await run('say', ['-v', VOICES[accent], '-r', rate, '-o', tmp, input]);
    await run('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', tmp, out]);
  } finally {
    rmSync(tmp, { force: true });
  }
  return file;
}

/** Atomic write: a crash mid-write never leaves a truncated manifest behind. */
function writeManifest(manifest: Manifest): void {
  const tmp = `${MANIFEST_PATH}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(manifest, null, 2)}\n`);
  renameSync(tmp, MANIFEST_PATH);
}

function needsRender(manifest: Manifest, job: AudioJob, accent: Accent): boolean {
  const existing = manifest.clips[job.key]?.[accent];
  if (existing?.status === 'studio') return false; // never overwrite a studio recording
  if (existing?.source) return false; // made by a better generator (Kokoro, ElevenLabs): `say` never replaces it
  return !(existing && existsSync(join(ROOT, existing.file)) && !FORCE);
}

/** Brings freshly rendered clips to the shared loudness target (same step the phoneme generator runs). */
async function normalizeLoudness(files: readonly string[]): Promise<void> {
  if (files.length === 0) return;
  await run('python3', [NORMALIZE_SCRIPT, '--files', ...files], { maxBuffer: 16 * 1024 * 1024 });
}

/** Renders one accent; the manifest is saved even if a render fails, keeping finished clips. */
async function renderAccent(manifest: Manifest, jobs: readonly AudioJob[], accent: Accent): Promise<void> {
  mkdirSync(join(ROOT, accent), { recursive: true });
  let done = 0;
  const rendered: string[] = [];
  try {
    for (const job of jobs) {
      if (!needsRender(manifest, job, accent)) continue;
      const file = await render(job, accent);
      manifest.clips[job.key] = { ...manifest.clips[job.key], [accent]: { file, status: 'draft' } };
      rendered.push(file);
      if (++done % 100 === 0) console.log(`${accent}: ${done} clips rendered`);
    }
  } finally {
    writeManifest(manifest);
    // after the manifest is saved (it may refresh durationMs there); also covers a partial run.
    // A failure here is reported and fails the process, but never hides an error thrown by the render loop.
    await normalizeLoudness(rendered).catch((error: unknown) => {
      console.error(`Loudness normalization failed: ${error instanceof Error ? error.message : error}`);
      process.exitCode = 1;
    });
  }
}

async function main(): Promise<void> {
  if (process.platform !== 'darwin') throw new Error('Draft audio generation needs macOS (say + afconvert).');
  const manifest: Manifest = ManifestSchema.parse(JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')));
  const all = collectAudioJobs();
  const jobs = all.filter((job) => job.kind !== 'phoneme');
  console.log(`Skipping ${all.length - jobs.length} phoneme jobs. ${PHONEME_SCRIPT_HINT}`);
  for (const accent of ['us', 'uk'] as const) await renderAccent(manifest, jobs, accent);
  console.log(`Manifest written with ${Object.keys(manifest.clips).length} keys.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

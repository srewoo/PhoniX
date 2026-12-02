import { z } from 'zod';
import '@phonix/core'; // side effect: core sets zod jitless (no CSP-violating eval probe) before this file parses at import time
import type { Accent } from '@phonix/core';
import raw from '../public/audio/manifest.json';

const ClipSchema = z.object({
  file: z.string().regex(/^(us|uk)\/[a-z0-9.\-]+\.m4a$/),
  status: z.enum(['draft', 'studio']),
  /** Who made the clip: "elevenlabs-draft" (spoken by ElevenLabs) or "elevenlabs-cut" (a phoneme cut from an ElevenLabs word clip). */
  source: z.string().regex(/^[a-z0-9-]+$/).optional(),
  /** Measured clip length; written for phoneme clips so tests can guard them without decoding audio. */
  durationMs: z.number().int().positive().optional(),
}).strict();
export const ManifestSchema = z.object({
  version: z.literal(1),
  clips: z.record(z.string(), z.object({ us: ClipSchema.optional(), uk: ClipSchema.optional() }).strict()),
}).strict();
export type Manifest = z.output<typeof ManifestSchema>;

export const MANIFEST: Manifest = ManifestSchema.parse(raw);

export const clipFile = (manifest: Manifest, key: string, accent: Accent): string | null =>
  manifest.clips[key]?.[accent]?.file ?? null;

export const isPhonemeKey = (key: string): boolean => key.startsWith('phoneme.');

import { z } from 'zod';
import '@phonix/core'; // side effect: core sets zod jitless (no CSP-violating eval probe) before this file parses at import time
import { DEFAULT_LANGUAGE, type Accent, type Language } from '@phonix/core';
import raw from '../public/audio/clips.json';

const ClipSchema = z.object({
  file: z.string().regex(/^(us|uk|[a-z]{2,3}-[a-z0-9]{2,8})\/[a-z0-9.\-]+\.m4a$/),
  status: z.enum(['draft', 'studio']),
  /** Who made the clip: "elevenlabs-draft" (spoken by ElevenLabs) or "elevenlabs-cut" (a phoneme cut from an ElevenLabs word clip). */
  source: z.string().regex(/^[a-z0-9-]+$/).optional(),
  /** Measured clip length; written for phoneme clips so tests can guard them without decoding audio. */
  durationMs: z.number().int().positive().optional(),
}).strict();
export const ManifestSchema = z.object({
  version: z.literal(1),
  /** Per key, one entry per clip folder: `us`/`uk` for English, `<language>-<accent>` (e.g. `es-mx`) for another language. */
  clips: z.record(z.string(), z.object({ us: ClipSchema.optional(), uk: ClipSchema.optional() }).catchall(ClipSchema)),
}).strict();
export type Manifest = z.output<typeof ManifestSchema>;

export const MANIFEST: Manifest = ManifestSchema.parse(raw);

/**
 * Folder (and manifest entry name) that holds one language's clips for an accent. English keeps its original `us` and `uk`
 * so existing paths do not move; every other language is `<language>-<accent>`.
 */
export const clipFolder = (language: Language, accent: Accent | string): string =>
  language === DEFAULT_LANGUAGE ? accent : `${language}-${accent}`;

export const clipFile = (manifest: Manifest, key: string, accent: Accent | string, language: Language = DEFAULT_LANGUAGE): string | null =>
  manifest.clips[key]?.[clipFolder(language, accent)]?.file ?? null;

export const isPhonemeKey = (key: string): boolean => key.startsWith('phoneme.');

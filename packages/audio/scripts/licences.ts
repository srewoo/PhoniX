import type { Manifest } from '../src/manifest';

/** Whether a clip may be used in something sold, by who made it. `false` means not under the terms it was made on. */
const COMMERCIAL: Readonly<Record<string, boolean>> = {
  'kokoro-draft': true, // Kokoro-82M, weights under Apache-2.0
  'elevenlabs-draft': false, // rendered on the ElevenLabs free plan
  'elevenlabs-cut': false, // a phoneme cut out of one of those clips
};

export interface LicenceReport {
  readonly bySource: Readonly<Record<string, number>>;
  /** Clip files that may not be used commercially, or whose origin is not recorded. */
  readonly blocked: readonly string[];
}

/** A studio recording is the owner's own. Anything else must name a source that is known to be free to use. */
export function licenceReport(manifest: Manifest): LicenceReport {
  const bySource: Record<string, number> = {};
  const blocked: string[] = [];
  for (const clip of Object.values(manifest.clips).flatMap((c) => Object.values(c))) {
    if (!clip) continue;
    const source = clip.status === 'studio' ? 'studio' : clip.source ?? 'unknown';
    bySource[source] = (bySource[source] ?? 0) + 1;
    if (source !== 'studio' && COMMERCIAL[source] !== true) blocked.push(clip.file);
  }
  return { bySource, blocked };
}

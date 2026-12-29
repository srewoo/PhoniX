import { describe, expect, it } from 'vitest';
import { ManifestSchema } from '../src/manifest';
import { licenceReport } from './licences';

const clip = (name: string, over: Record<string, unknown>) => ({ us: { file: `us/${name}.m4a`, status: 'draft', ...over } });

describe('licenceReport', () => {
  it('passes only studio clips and sources known to be free to use', () => {
    const report = licenceReport(ManifestSchema.parse({ version: 1, clips: {
      a: clip('a', { source: 'kokoro-draft' }), b: clip('b', { source: 'elevenlabs-draft' }), c: clip('c', { source: 'elevenlabs-cut' }),
      d: clip('d', {}), e: clip('e', { status: 'studio' }), f: clip('f', { source: 'somewhere-new' }),
    } }));
    expect(report.blocked).toEqual(['us/b.m4a', 'us/c.m4a', 'us/d.m4a', 'us/f.m4a']);
    expect(report.bySource).toEqual({ 'kokoro-draft': 1, 'elevenlabs-draft': 1, 'elevenlabs-cut': 1, unknown: 1, studio: 1, 'somewhere-new': 1 });
  });
});

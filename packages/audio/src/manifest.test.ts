import { describe, expect, it } from 'vitest';
import { clipFile, isPhonemeKey, ManifestSchema } from './manifest';

const manifest = ManifestSchema.parse({
  version: 1,
  clips: { 'word.cat': { us: { file: 'us/word.cat.m4a', status: 'draft' }, uk: { file: 'uk/word.cat.m4a', status: 'studio' } } },
});

describe('manifest', () => {
  it('resolves files per accent', () => {
    expect(clipFile(manifest, 'word.cat', 'uk')).toBe('uk/word.cat.m4a');
    expect(clipFile(manifest, 'word.dog', 'us')).toBeNull();
  });
  it('identifies phoneme keys', () => {
    expect(isPhonemeKey('phoneme.sh')).toBe(true);
    expect(isPhonemeKey('word.ship')).toBe(false);
  });
});

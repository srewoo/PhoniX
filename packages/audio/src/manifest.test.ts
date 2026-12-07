import { describe, expect, it } from 'vitest';
import { clipFile, clipFolder, isPhonemeKey, ManifestSchema } from './manifest';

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
  it('keeps English folders as us/uk and prefixes other languages', () => {
    expect(clipFolder('en', 'us')).toBe('us');
    expect(clipFolder('en', 'uk')).toBe('uk');
    expect(clipFolder('es' as 'en', 'mx')).toBe('es-mx');
  });
  it('resolves another language from its own folder entry and never from English', () => {
    const m = ManifestSchema.parse({ version: 1, clips: { 'word.sol': { 'es-mx': { file: 'es-mx/word.sol.m4a', status: 'draft' } } } });
    expect(clipFile(m, 'word.sol', 'mx', 'es' as 'en')).toBe('es-mx/word.sol.m4a');
    expect(clipFile(m, 'word.sol', 'us')).toBeNull();
    expect(clipFile(manifest, 'word.cat', 'us', 'es' as 'en')).toBeNull();
  });
  it('rejects a clip whose file is outside a language folder', () => {
    expect(() => ManifestSchema.parse({ version: 1, clips: { a: { 'es-mx': { file: 'x/a.m4a', status: 'draft' } } } })).toThrow();
  });
});

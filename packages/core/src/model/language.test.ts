import { describe, expect, it } from 'vitest';
import { DEFAULT_LANGUAGE, hasLanguageChoice, LANGUAGE_IDS, LANGUAGES, languageInfo, localeTag, type LanguageRegistry } from './language';

describe('language registry', () => {
  it('has English as the default, with US and UK accents', () => {
    expect(DEFAULT_LANGUAGE).toBe('en');
    expect(LANGUAGES.map((l) => l.id)).toEqual([...LANGUAGE_IDS]);
    expect(languageInfo('en')?.accents.map((a) => a.id)).toEqual(['us', 'uk']);
  });
  it('maps English accents to BCP-47 tags', () => {
    expect(localeTag('en', 'us')).toBe('en-US');
    expect(localeTag('en', 'uk')).toBe('en-GB');
  });
  it('falls back to the default accent, and to undefined for an unknown language', () => {
    expect(localeTag('en', 'zz')).toBe('en-US');
    expect(localeTag('xx' as 'en', 'us')).toBeUndefined();
  });
  it('reports a choice only when more than one language is registered', () => {
    expect(hasLanguageChoice()).toBe(false);
    const two: LanguageRegistry = [...LANGUAGES, { id: 'es' as 'en', name: 'Español', accents: [{ id: 'mx', label: 'Español (México)', tag: 'es-MX' }] }];
    expect(hasLanguageChoice(two)).toBe(true);
    expect(localeTag('es' as 'en', 'mx', two)).toBe('es-MX');
  });
});

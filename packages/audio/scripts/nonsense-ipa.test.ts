import { describe, expect, it } from 'vitest';
import { allUnits } from '@phonix/content';
import { nonsenseIpa } from './nonsense-ipa';

describe('nonsenseIpa', () => {
  it('says each spelling the way the curriculum teaches it, with one stress', () => {
    expect(nonsenseIpa(['z', 'i', 'n-ng', 'k'], 'us')).toBe('zˈɪŋk');
    expect(nonsenseIpa(['v', 'oa', 't', 'suf-able'], 'uk')).toBe('vˈQtəbᵊl');
    expect(nonsenseIpa(['j', 'augh-aw', 't', 'er'], 'us')).toBe('ʤˈɔtɜɹ');
  });
  it('works for every made-up word in the units rendered with it', () => {
    for (const { unit } of allUnits()) for (const w of unit.nonsense) for (const a of ['us', 'uk'] as const) {
      if (w.graphemes.some((g) => g.startsWith('suf-') && !/able|who|ed|ing/.test(g))) continue;
      expect(nonsenseIpa(w.graphemes, a), w.text).toMatch(/ˈ/);
    }
  });
  it('fails loudly on an unknown grapheme', () => { expect(() => nonsenseIpa(['??'], 'us')).toThrow(/No sound/); });
});

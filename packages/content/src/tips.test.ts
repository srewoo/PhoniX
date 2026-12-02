import { describe, expect, it } from 'vitest';
import { allUnits, GRAPHEMES, INSTRUCTIONS, PHONEME_BY_ID, SOUND_TIPS, tipKey, tipsForFocus } from './index';

const sentences = (t: string) => t.split(/[.!?:]\s|[.!?]$/).filter(Boolean);

describe('sound tips', () => {
  it('has one tip per phoneme, for a real phoneme, with a spoken instruction entry', () => {
    const ids = SOUND_TIPS.map((t) => t.phoneme);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of SOUND_TIPS) {
      expect(PHONEME_BY_ID.has(t.phoneme)).toBe(true);
      expect(INSTRUCTIONS[tipKey(t.phoneme)]).toBe(t.text);
    }
  });
  it('is short: at most two sentences and under 80 characters each sentence', () => {
    for (const t of SOUND_TIPS) {
      const parts = t.text.split(/(?<=[.!?])\s+/);
      expect(parts.length, t.text).toBeLessThanOrEqual(2);
      for (const p of parts) expect(p.length, t.text).toBeLessThanOrEqual(80);
    }
    expect(sentences('a. b')).toHaveLength(2);
  });
  it('covers every confusable pair, m/n, the short vowels and the stop sounds', () => {
    const have = new Set(SOUND_TIPS.map((t) => t.phoneme));
    for (const p of ['th', 'dh', 's', 'z', 'f', 'v', 'p', 'b', 't', 'd', 'k', 'g', 'ch', 'j', 'sh', 'm', 'n', 'ae', 'eh', 'ih', 'o', 'uh']) expect(have.has(p), p).toBe(true);
  });
  it('says "no uh" for every stop sound and a buzz cue for voiced and unvoiced pairs', () => {
    for (const p of ['p', 'b', 't', 'd', 'k', 'g']) expect(SOUND_TIPS.find((t) => t.phoneme === p)!.text).toMatch(/\buh\b/);
    for (const p of ['s', 'z', 'f', 'v', 'th', 'dh', 'ch', 'j', 'sh', 'p', 'b', 't', 'd', 'k', 'g']) expect(SOUND_TIPS.find((t) => t.phoneme === p)!.text).toMatch(/buzz|quiet/i);
  });
  it('gives each unit a tip for every tipped sound it teaches, once per sound', () => {
    for (const { unit } of allUnits()) {
      const tips = tipsForFocus(unit.focus.map((id) => GRAPHEMES.get(id)));
      const phonemes = unit.focus.map((id) => GRAPHEMES.get(id)?.phoneme).filter((p): p is string => !!p);
      const tipped = new Set(phonemes.filter((p) => SOUND_TIPS.some((t) => t.phoneme === p)));
      const shown = tips.filter((t) => t !== undefined).map((t) => t!.phoneme);
      expect(new Set(shown).size, unit.id).toBe(shown.length);
      expect(new Set(shown), unit.id).toEqual(tipped);
    }
  });
  it('puts the tip on the first card of a sound and none on later spellings (c, k, ck)', () => {
    const tips = tipsForFocus(['c', 'k', 'ck'].map((id) => GRAPHEMES.get(id)));
    expect(tips.map((t) => t?.phoneme)).toEqual(['k', undefined, undefined]);
  });
  it('gives sounds without a tip none (y, w, ar)', () => {
    expect(tipsForFocus(['y', 'w', 'ar'].map((id) => GRAPHEMES.get(id)))).toEqual([undefined, undefined, undefined]);
  });
});

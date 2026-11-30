import { describe, expect, it } from 'vitest';
import { GAME_IDS } from '@phonix/core';
import { GRAPHEMES, INSTRUCTIONS, PHONEMES, PHONEME_BY_ID, PRAISE } from './index';

describe('catalog', () => {
  it('has unique phoneme ids', () => {
    expect(new Set(PHONEMES.map((p) => p.id)).size).toBe(PHONEMES.length);
  });
  it('covers at least 44 phonemes', () => {
    expect(PHONEMES.length).toBeGreaterThanOrEqual(44);
  });
  it('maps every non-morpheme grapheme to a known phoneme', () => {
    for (const g of GRAPHEMES.values()) {
      if (g.kind === 'morpheme') expect(g.say, g.id).toBeTruthy();
      else expect(PHONEME_BY_ID.has(g.phoneme ?? ''), g.id).toBe(true);
    }
  });
  it('has an instruction for every game', () => {
    for (const id of GAME_IDS) expect(INSTRUCTIONS[`instruction.${id}`], id).toBeTruthy();
  });
  it('has gentle praise lines without em dashes', () => {
    expect(PRAISE.length).toBeGreaterThanOrEqual(8);
    for (const line of [...PRAISE, ...Object.values(INSTRUCTIONS)]) expect(line).not.toContain('—');
  });
});

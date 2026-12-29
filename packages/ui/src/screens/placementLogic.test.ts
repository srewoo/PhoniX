import { describe, expect, it } from 'vitest';
import { nextRoundIndex, placementRounds, suggestLevel, storyOpen, PLACEMENT_PROBES } from './placementLogic';
import { GRAPHEMES } from '@phonix/content';

const ALL_SOUNDS: readonly boolean[] = Array.from({ length: 7 }, () => true);

describe('placement', () => {
  it('has one sound item per world 1-7 then a CVC and a magic-e reading item', () => {
    const kinds = placementRounds(1).map((r) => r.kind);
    expect(kinds).toEqual(['sound', 'sound', 'sound', 'sound', 'sound', 'sound', 'sound', 'decode', 'decode']);
  });
  it('reading items are written words with three picture options, one of them right', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const [cvc, magic] = placementRounds(seed).slice(7);
      if (cvc?.kind !== 'decode' || magic?.kind !== 'decode') throw new Error('expected decode rounds');
      for (const r of [cvc, magic]) {
        expect(r.round.options).toHaveLength(3);
        expect(r.round.options).toContain(r.word);
        expect(r.round.answer).toBe(r.word);
        expect(Object.keys(r.round.pictures ?? {})).toHaveLength(3);
      }
      expect(cvc.word).toHaveLength(3);
      expect(magic.word).toMatch(/^[a-z]+e$/);
    }
  });
  it('every probe grapheme exists in the catalog', () => {
    PLACEMENT_PROBES.forEach((p) => expect(GRAPHEMES.has(p.graphemeId)).toBe(true));
  });
  it('suggests basic when an early sound is missed', () => {
    expect(suggestLevel([true, false, false])).toBe('basic');
  });
  it('suggests basic when every sound is right but the CVC word is wrong', () => {
    expect(suggestLevel([...ALL_SOUNDS, false, true])).toBe('basic');
    expect(suggestLevel([...ALL_SOUNDS, false, false])).toBe('basic');
  });
  it('suggests intermediate when the CVC word is right and the magic-e word wrong', () => {
    expect(suggestLevel([...ALL_SOUNDS, true, false])).toBe('intermediate');
  });
  it('suggests advanced only when both reading items are right', () => {
    expect(suggestLevel([...ALL_SOUNDS, true, true])).toBe('advanced');
  });
  it('suggests intermediate when the first sound miss is in world 4-6 and the CVC word is right', () => {
    expect(suggestLevel([true, true, true, false, false, true])).toBe('intermediate');
    expect(suggestLevel([true, true, true, false, false, false])).toBe('basic');
  });
  it('does not ask the reading items when the sounds stop before world 4', () => {
    expect(nextRoundIndex([true, false, false])).toBeNull();
    expect(nextRoundIndex([true, true])).toBe(2);
  });
  it('asks the reading items after the sounds, including after two misses in world 4+', () => {
    expect(nextRoundIndex(ALL_SOUNDS)).toBe(7);
    expect(nextRoundIndex([...ALL_SOUNDS, true])).toBe(8);
    expect(nextRoundIndex([...ALL_SOUNDS, true, true])).toBeNull();
    expect(nextRoundIndex([true, true, true, false, false])).toBe(7);
    expect(nextRoundIndex([true, true, true, true, true, false, false, true])).toBe(8);
  });
  it('storyOpen is false for an unknown world', () => {
    expect(storyOpen(99, { unitResults: {} } as never)).toBe(false);
  });
  it('storyOpen: a world that grew keeps its book open for a child who played the lessons it was written for', () => {
    const played = (world: number, count: number) => ({ unitResults: Object.fromEntries(
      Array.from({ length: count }, (_, i) => [`w${world}-u${String(i + 1).padStart(2, '0')}`, { bestStars: 1, attempts: 1, masteredOn: null }])) }) as never;
    expect(storyOpen(3, played(3, 8))).toBe(false);
    expect(storyOpen(3, played(3, 9))).toBe(true);
    expect(storyOpen(5, played(5, 13))).toBe(false);
    expect(storyOpen(5, played(5, 14))).toBe(true);
  });
});

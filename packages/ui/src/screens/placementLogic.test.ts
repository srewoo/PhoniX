import { describe, expect, it } from 'vitest';
import { placementRounds, suggestLevel, worldComplete, PLACEMENT_PROBES } from './placementLogic';
import { GRAPHEMES } from '@phonix/content';

describe('placement', () => {
  it('has one probe per world 1-7', () => {
    expect(placementRounds(1)).toHaveLength(7);
  });
  it('every probe grapheme exists in the catalog', () => {
    PLACEMENT_PROBES.forEach((p) => expect(GRAPHEMES.has(p.graphemeId)).toBe(true));
  });
  it('suggests basic when an early sound is missed', () => {
    expect(suggestLevel([true, false, false])).toBe('basic');
  });
  it('suggests intermediate when the first miss is in world 4-6', () => {
    expect(suggestLevel([true, true, true, false, false])).toBe('intermediate');
  });
  it('suggests advanced when everything is right', () => {
    expect(suggestLevel([true, true, true, true, true, true, true])).toBe('advanced');
  });
  it('worldComplete is false for an unknown world', () => {
    expect(worldComplete(99, { unitResults: {} } as never)).toBe(false);
  });
});

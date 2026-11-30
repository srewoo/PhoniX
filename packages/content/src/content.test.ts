import { describe, expect, it } from 'vitest';
import { validateCurriculum } from '@phonix/core';
import { GRAPHEMES, WORLDS, WORLD_UNIT_COUNT_BY_ID, allUnits, findUnit, knownWordsBefore, taughtGraphemesThrough, worldsForLevel } from './index';

const EXPECTED_WORLD_IDS = [1, 2, 3, 4, 5, 6, 7, 8];
const REQUIRE_ALL = true;

describe('curriculum content', () => {
  it('contains the expected worlds', () => {
    expect(WORLDS.map((w) => w.id)).toEqual(EXPECTED_WORLD_IDS);
  });
  it('passes the curriculum validator', () => {
    expect(validateCurriculum(WORLDS, GRAPHEMES, { requireAllWorlds: REQUIRE_ALL })).toEqual([]);
  });
  it('has 76 units and two advanced worlds', () => {
    expect(allUnits().length).toBe(76);
    expect(worldsForLevel('advanced').map((w) => w.id)).toEqual([7, 8]);
  });
  it('has globally unique unit ids', () => {
    const ids = allUnits().map((r) => r.unit.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('finds units and filters by level', () => {
    expect(findUnit('w1-u01')?.world.id).toBe(1);
    expect(worldsForLevel('basic').map((w) => w.id)).toEqual([1, 2, 3].filter((id) => EXPECTED_WORLD_IDS.includes(id)));
  });
  it('lists words taught before a unit', () => {
    expect(knownWordsBefore('w1-u01')).toEqual([]);
    expect(knownWordsBefore('w1-u02')).toContain('sat');
  });
  it('contains no em dash in any learner-facing text', () => {
    expect(JSON.stringify(WORLDS)).not.toContain('—');
  });
});

describe('teaching order helpers', () => {
  it('accumulates focus graphemes through a unit', () => {
    expect(taughtGraphemesThrough('w1-u01')).toEqual(['s', 'a', 't', 'p']);
    expect(taughtGraphemesThrough('w1-u02')).toEqual(['s', 'a', 't', 'p', 'i', 'n']);
  });
  it('exposes unit counts per world', () => {
    expect(WORLD_UNIT_COUNT_BY_ID[1]).toBe(10);
  });
});

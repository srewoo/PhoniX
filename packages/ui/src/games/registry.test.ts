import { describe, expect, it } from 'vitest';
import { GAME_IDS, createRng } from '@phonix/core';
import { allUnits, GRAPHEMES, knownWordsBefore, taughtGraphemesThrough } from '@phonix/content';
import { GAMES } from './registry';

describe('game registry', () => {
  it('registers a real module for every game id', () => {
    for (const id of GAME_IDS) expect(GAMES[id].id).toBe(id);
  });
  it('builds valid rounds for every game in every unit of the curriculum', () => {
    const units = allUnits();
    expect(units.length).toBe(114); // 110 that teach letters and the 4 of Listening Land
    const exercised = new Set<string>();
    for (const { world, unit } of units) {
      for (const gameId of unit.games) {
        exercised.add(gameId);
        const rounds = GAMES[gameId].buildRounds(unit, {
          unitId: unit.id, catalog: GRAPHEMES, rng: createRng(1), level: world.level,
          taughtGraphemes: taughtGraphemesThrough(unit.id), knownWords: knownWordsBefore(unit.id),
        });
        expect(rounds.length, `${unit.id} ${gameId}`).toBeGreaterThan(0);
        for (const r of rounds as unknown as { answer?: string; options?: readonly string[] }[]) {
          if (r.answer !== undefined && r.options) expect(r.options, `${unit.id} ${gameId}`).toContain(r.answer);
        }
      }
    }
    expect([...exercised].sort()).toEqual([...GAME_IDS].sort());
  });
});

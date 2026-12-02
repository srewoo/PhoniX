import { describe, expect, it } from 'vitest';
import { createRng, pickSpeedSounds } from '@phonix/core';
import { allUnits, GRAPHEMES } from '@phonix/content';
import { buildFinaleRounds, FINALE_MIN, FINALE_ROUNDS, FINALE_SHOWN } from './finaleRounds';

const SOUNDS = ['s', 'a', 't', 'p', 'i', 'n', 'm', 'd'];

describe('buildFinaleRounds', () => {
  it('needs at least four sounds', () => {
    expect(FINALE_MIN).toBe(4);
    expect(buildFinaleRounds(['s', 'a', 't'], 1)).toEqual([]);
    expect(buildFinaleRounds(SOUNDS.slice(0, 4), 1)).toHaveLength(FINALE_ROUNDS);
  });
  it('shows four different drilled sounds, covers one of them, and offers it with two other drilled sounds', () => {
    for (let seed = 1; seed < 60; seed++) {
      for (const r of buildFinaleRounds(SOUNDS, seed)) {
        expect(r.shown).toHaveLength(FINALE_SHOWN);
        expect(new Set(r.shown).size).toBe(FINALE_SHOWN);
        expect(r.shown.every((id) => SOUNDS.includes(id))).toBe(true);
        const missing = r.shown[r.hidden] as string;
        expect(r.options).toHaveLength(3);
        expect(new Set(r.options).size).toBe(3);
        expect(r.options).toContain(missing);
        expect(r.options.every((id) => SOUNDS.includes(id))).toBe(true);
      }
    }
  });
  it('with more than four drilled sounds the wrong choices were not in the row (a real memory check)', () => {
    for (let seed = 1; seed < 40; seed++) {
      for (const r of buildFinaleRounds(SOUNDS, seed)) {
        const wrong = r.options.filter((id) => id !== r.shown[r.hidden]);
        expect(wrong.every((id) => !r.shown.includes(id))).toBe(true);
      }
    }
  });
  it('with exactly four drilled sounds the wrong choices are two of the others', () => {
    for (let seed = 1; seed < 20; seed++) {
      for (const r of buildFinaleRounds(SOUNDS.slice(0, 4), seed)) {
        expect([...r.shown].sort()).toEqual(SOUNDS.slice(0, 4).sort());
        expect(new Set(r.options).size).toBe(3);
      }
    }
  });
  it('covers a different sound in the second round', () => {
    for (let seed = 1; seed < 60; seed++) {
      const [a, b] = buildFinaleRounds(SOUNDS, seed);
      expect(a!.shown[a!.hidden]).not.toBe(b!.shown[b!.hidden]);
    }
  });
  it('is the same for a seed and varies with it', () => {
    expect(buildFinaleRounds(SOUNDS, 3)).toEqual(buildFinaleRounds(SOUNDS, 3));
    expect(new Set([1, 2, 3, 4, 5, 6].map((s) => JSON.stringify(buildFinaleRounds(SOUNDS, s)))).size).toBeGreaterThan(1);
  });

  it('same-sound choices (c for k, ck for k) and same-looking ones (th, voiced th) are never wrong choices', () => {
    const sounds = ['k', 'c', 'ck', 'th', 'th-v', 'm', 's', 'a'];
    for (let seed = 1; seed <= 60; seed++) {
      for (const r of buildFinaleRounds(sounds, seed)) {
        const missing = GRAPHEMES.get(r.shown[r.hidden]!)!;
        const wrong = r.options.filter((o) => o !== missing.id).map((o) => GRAPHEMES.get(o)!);
        expect(wrong).toHaveLength(2);
        for (const w of wrong) { expect(w.phoneme).not.toBe(missing.phoneme); expect(w.display).not.toBe(missing.display); }
        const looks = r.options.map((o) => GRAPHEMES.get(o)!.display);
        expect(new Set(looks).size).toBe(looks.length);
      }
    }
  });

  it('real curriculum sweep: every unit, many seeds: the drilled sounds are one per phoneme and no wrong choice sounds or looks like the answer', () => {
    const units = allUnits();
    let checked = 0;
    units.forEach((cur, idx) => {
      const completed = units.slice(0, idx).map((r) => [...r.unit.focus]).reverse();
      for (let seed = 1; seed <= 10; seed++) {
        const drilled = pickSpeedSounds({ currentFocus: cur.unit.focus, completedFocus: completed, catalog: GRAPHEMES, rng: createRng(seed) });
        const phonemes = drilled.map((id) => GRAPHEMES.get(id)!.phoneme);
        expect(new Set(phonemes).size, `${cur.unit.id} drills ${drilled.join()}`).toBe(phonemes.length);
        for (const r of buildFinaleRounds(drilled, seed)) {
          const missing = GRAPHEMES.get(r.shown[r.hidden]!)!;
          for (const o of r.options.filter((x) => x !== missing.id).map((x) => GRAPHEMES.get(x)!)) {
            expect(o.phoneme, `${cur.unit.id}: ${missing.id} vs ${o.id}`).not.toBe(missing.phoneme);
            expect(o.display, `${cur.unit.id}: ${missing.id} vs ${o.id}`).not.toBe(missing.display);
          }
          checked++;
        }
      }
    });
    expect(checked).toBeGreaterThan(1000);
  });
});

import { describe, expect, it } from 'vitest';
import { LETTER_STROKES, strokesFor, type Point } from './letterStrokes';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');
const len = (pts: readonly Point[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - (pts[i] as Point)[0], p[1] - (pts[i] as Point)[1]), 0);

describe('letter stroke data', () => {
  it('has exactly the 26 lowercase letters', () => {
    expect([...LETTER_STROKES.keys()].sort()).toEqual(ALPHABET);
    expect(strokesFor('A')).toBeUndefined();
    expect(strokesFor('th')).toBeUndefined();
  });
  it('every letter has at least one stroke, each with points inside the 0..100 box and a start that is its first point', () => {
    for (const letter of ALPHABET) {
      const glyph = strokesFor(letter)!;
      expect(glyph.strokes.length, letter).toBeGreaterThanOrEqual(1);
      for (const s of glyph.strokes) {
        expect(s.points.length, letter).toBeGreaterThanOrEqual(1);
        expect(s.start, letter).toEqual(s.points[0]);
        for (const [x, y] of s.points) {
          expect(x, `${letter} x`).toBeGreaterThanOrEqual(0); expect(x, `${letter} x`).toBeLessThanOrEqual(100);
          expect(y, `${letter} y`).toBeGreaterThanOrEqual(0); expect(y, `${letter} y`).toBeLessThanOrEqual(100);
        }
      }
    }
  });
  it('lines have real length; only the dots of i and j are single points', () => {
    for (const letter of ALPHABET) {
      for (const s of strokesFor(letter)!.strokes) {
        if (s.dot) { expect('ij', letter).toContain(letter); expect(s.points).toHaveLength(1); } else expect(len(s.points), letter).toBeGreaterThan(20);
      }
    }
  });
  it('strokes are ordered the way the letter is written: stems first, dots and crossbars last, round letters start top right', () => {
    const first = (l: string, i = 0) => strokesFor(l)!.strokes[i]!;
    for (const l of 'bhklmnp') expect(first(l).start[1], `${l} stem starts at the top`).toBeLessThanOrEqual(38);
    for (const l of 'ij') { const [stem, dot] = strokesFor(l)!.strokes; expect(stem!.dot).toBeUndefined(); expect(dot!.dot).toBe(true); }
    for (const l of 'tfx') expect(strokesFor(l)!.strokes).toHaveLength(2);
    expect(strokesFor('k')!.strokes).toHaveLength(3);
    expect(strokesFor('m')!.strokes).toHaveLength(3);
    for (const l of 'cadgqo') { const [x, y] = first(l).start; expect(x, `${l} starts right of centre`).toBeGreaterThan(50); expect(y, `${l} starts in the top half`).toBeLessThan(57); }
    // The tall stem of d is written after the round body; of b and p before the bowl.
    expect(first('d', 1).start[1]).toBeLessThan(first('d', 0).start[1]);
    expect(first('b', 0).start[1]).toBeLessThan(first('b', 1).start[1] + 1);
  });
  it('multi-stroke letters never start two strokes at the same place', () => {
    for (const letter of ALPHABET) {
      const starts = strokesFor(letter)!.strokes.map((s) => s.start.join(','));
      expect(new Set(starts).size, letter).toBe(starts.length);
    }
  });
});

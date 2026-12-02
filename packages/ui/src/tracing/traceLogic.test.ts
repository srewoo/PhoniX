import { staticHint } from './TracePanel';
import { describe, expect, it } from 'vitest';
import { GRAPHEMES, strokesFor, type LetterStroke, type Point } from '@phonix/content';
import { densify, evaluateStroke, pathLength, pointAlong, START_TRACE, submitTrail, TRACE, traceLetter } from './traceLogic';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');
const stroke = (l: string, i = 0): LetterStroke => strokesFor(l)!.strokes[i]!;

/** A finger-like trail along the stroke: samples ~3 units apart, with a repeatable wobble of `wobble` units. */
function trace(s: LetterStroke, { wobble = 0, from = 0, to = 1, shift = [0, 0] as Point }: { wobble?: number; from?: number; to?: number; shift?: Point } = {}): Point[] {
  const dense = densify(s.points, 3);
  const a = Math.floor(from * (dense.length - 1)); const b = Math.ceil(to * (dense.length - 1));
  return dense.slice(a, b + 1).map((p, i): Point => [p[0] + shift[0] + Math.sin(i * 1.7) * wobble, p[1] + shift[1] + Math.cos(i * 2.3) * wobble]);
}

describe('evaluateStroke: the constants', () => {
  it('are generous but sane (documented in TRACE)', () => {
    expect(TRACE.START_TOLERANCE).toBeGreaterThanOrEqual(12);
    expect(TRACE.CORRIDOR).toBeLessThan(TRACE.START_TOLERANCE);
    expect(TRACE.COVERAGE_MIN).toBeLessThanOrEqual(0.85);
  });
});

describe('evaluateStroke over all 26 letters', () => {
  it('a correct trace of every stroke passes', () => {
    for (const l of ALPHABET) strokesFor(l)!.strokes.forEach((s, i) => expect(evaluateStroke(s, trace(s)), `${l}${i + 1}`).toMatchObject({ accepted: true, reason: 'ok' }));
  });
  it('a sloppy but close trace (wobble of 5 units, start 8 units off) passes', () => {
    for (const l of ALPHABET) strokesFor(l)!.strokes.forEach((s, i) => {
      const t = trace(s, { wobble: 5 }); t[0] = [s.start[0] + 6, s.start[1] + 5];
      expect(evaluateStroke(s, t), `${l}${i + 1}`).toMatchObject({ accepted: true });
    });
  });
  it('a reversed trace fails: it starts at the wrong end (every line stroke)', () => {
    for (const l of ALPHABET) strokesFor(l)!.strokes.forEach((s, i) => {
      if (s.dot) return;
      const t = [...trace(s)].reverse();
      const v = evaluateStroke(s, t);
      // Closed loops (a, d, g, o, q) end where they start, so a reversed trace of those is a start-at-the-dot trace going the wrong way round.
      expect(v.accepted, `${l}${i + 1} reversed`).toBe(false);
    });
  });
  it('a trace shifted 30 units away fails, and a scribble in the middle of the box fails', () => {
    for (const l of ALPHABET) strokesFor(l)!.strokes.forEach((s, i) => {
      if (s.dot) return;
      expect(evaluateStroke(s, trace(s, { shift: [30, 0] })).accepted, `${l}${i + 1} shifted`).toBe(false);
    });
    const scribble: Point[] = Array.from({ length: 60 }, (_, i) => [50 + Math.sin(i) * 3, 57 + Math.cos(i * 1.3) * 3]);
    for (const l of ALPHABET) expect(evaluateStroke(stroke(l), scribble).accepted, `${l} scribble`).toBe(false);
  });
  it('a trace that is far too wobbly (20 units) fails', () => {
    expect(evaluateStroke(stroke('o'), trace(stroke('o'), { wobble: 20 })).accepted).toBe(false);
  });
});

describe('evaluateStroke reasons', () => {
  it('starting away from the dot is "start"', () => {
    const t = trace(stroke('l'), { from: 0.5 });
    expect(evaluateStroke(stroke('l'), t)).toMatchObject({ accepted: false, reason: 'start' });
    expect(evaluateStroke(stroke('l'), [])).toMatchObject({ reason: 'start' });
  });
  it('lifting the finger early is "short"; a start then a swerve off the path is "off"', () => {
    expect(evaluateStroke(stroke('l'), trace(stroke('l'), { to: 0.5 }))).toMatchObject({ accepted: false, reason: 'short' });
    const swerve: Point[] = [...trace(stroke('l'), { to: 0.15 }), ...Array.from({ length: 20 }, (_, i): Point => [50 + i * 2.5, 30 + i])];
    expect(evaluateStroke(stroke('l'), swerve)).toMatchObject({ accepted: false, reason: 'off' });
  });
  it('starting at the dot but going round a loop the wrong way is "direction"', () => {
    const o = stroke('o');
    const t = [o.start, ...[...trace(o)].reverse()];
    expect(evaluateStroke(o, t)).toMatchObject({ accepted: false, reason: 'direction' });
  });
  it('cutting a corner (jumping ahead along a zig-zag) does not count as coverage', () => {
    const z = stroke('z');
    const cut: Point[] = densify([z.points[0] as Point, z.points[3] as Point], 3);
    expect(evaluateStroke(z, cut).accepted).toBe(false);
  });
  it('a dot is accepted by a tap near it and not by a tap elsewhere', () => {
    const dot = stroke('i', 1);
    expect(evaluateStroke(dot, [[52, 25]]).accepted).toBe(true);
    expect(evaluateStroke(dot, [[10, 90]])).toMatchObject({ accepted: false, reason: 'start' });
  });
});

describe('submitTrail (one letter, several strokes)', () => {
  it('moves through t: the stem, then the bar, then done; a failed stroke changes nothing', () => {
    const t = strokesFor('t')!;
    let p = START_TRACE;
    const bad = submitTrail(t, p, trace(t.strokes[1]!));
    expect(bad.progress).toEqual(START_TRACE);
    expect(bad.verdict.reason).toBe('start');
    const one = submitTrail(t, p, trace(t.strokes[0]!)); p = one.progress;
    expect(p).toEqual({ index: 1, done: false });
    const two = submitTrail(t, p, trace(t.strokes[1]!));
    expect(two.progress).toEqual({ index: 1, done: true });
    expect(submitTrail(t, two.progress, [])).toMatchObject({ progress: { done: true } });
  });
  it('writes every letter by tracing its strokes in order', () => {
    for (const l of ALPHABET) {
      const g = strokesFor(l)!;
      let p = START_TRACE;
      for (const s of g.strokes) p = submitTrail(g, p, trace(s, { wobble: 3 })).progress;
      expect(p.done, l).toBe(true);
    }
  });
});

describe('helpers', () => {
  it('traceLetter: single lowercase letters only, never suffixes or digraphs', () => {
    expect(traceLetter(GRAPHEMES.get('s')!)).toBe('s');
    expect(traceLetter(GRAPHEMES.get('e-open')!)).toBe('e');
    expect(traceLetter(GRAPHEMES.get('sh')!)).toBeUndefined();
    expect(traceLetter(GRAPHEMES.get('a_e')!)).toBeUndefined();
    expect(traceLetter(GRAPHEMES.get('suf-s')!)).toBeUndefined();
    expect(traceLetter({ kind: 'consonant', display: 'A' })).toBeUndefined();
  });
  it('pointAlong gives the start, the end, and the direction of travel', () => {
    const line: Point[] = [[0, 0], [10, 0], [10, 10]];
    expect(pathLength(line)).toBe(20);
    expect(pointAlong(line, 0)).toMatchObject({ at: [0, 0], angle: 0 });
    expect(pointAlong(line, 1).at).toEqual([10, 10]);
    expect(pointAlong(line, 0.75).angle).toBeCloseTo(Math.PI / 2);
    expect(pointAlong([[5, 5]], 0.5).at).toEqual([5, 5]);
  });
});

describe('reduced-motion Show me caption', () => {
  it('lists stroke order only for letters with more than one stroke', () => {
    expect(staticHint(1)).toBe('Start at the green dot and follow the arrow.');
    expect(staticHint(2)).toBe('Write the strokes in order: 1, 2.');
  });
});

import type { Grapheme } from '@phonix/core';
import { strokesFor, type LetterGlyph, type LetterStroke, type Point } from '@phonix/content';

/**
 * Letter tracing: pure hit-testing, no DOM. All numbers are in the 0..100 box of the stroke data (a letter's x-height is 38
 * units tall, so 12 units is about a third of it). They are deliberately generous: this is for 4 year olds with a fat finger,
 * tracing is never scored, and a stroke that is not accepted only resets itself.
 */
export const TRACE = {
  /** The trail must begin within this distance of the stroke's start dot. */
  START_TOLERANCE: 16,
  /** A trail point is "on the path" within this distance of the guide line (the corridor is twice this wide). */
  CORRIDOR: 12,
  /** At least this share of the trail must be inside the corridor ("stays on the path for most of its length"). */
  ON_PATH_MIN: 0.8,
  /** At least this share of the guide's length must be reached, in order, from the start. */
  COVERAGE_MIN: 0.8,
  /** Progress can jump forward at most this far (along the path) between two trail points: no cutting corners. */
  LOOKAHEAD: 22,
  /** A dot (i, j) is accepted when any trail point lands within this distance. */
  DOT_RADIUS: 14,
  /** Resampling step for the guide and the trail. */
  STEP: 1.5,
  /** Below this share of coverage, with a long enough trail, the child went the wrong way round. */
  WRONG_WAY_COVERAGE: 0.35,
} as const;

export type TraceReason = 'ok' | 'start' | 'off' | 'short' | 'direction';

export interface StrokeVerdict {
  readonly accepted: boolean;
  readonly reason: TraceReason;
  /** Share (0..1) of the guide reached in order from its start. */
  readonly coverage: number;
  /** Share (0..1) of the trail inside the corridor. */
  readonly onPath: number;
}

/** What is said when a stroke is not accepted (one gentle hint, never a "wrong"). */
export const TRACE_HINT: Readonly<Record<Exclude<TraceReason, 'ok'>, string>> = {
  start: 'instruction.trace-hint-start',
  off: 'instruction.trace-hint-follow',
  short: 'instruction.trace-hint-more',
  direction: 'instruction.trace-hint-arrow',
};

/** Every clip the tracing panel can play (for preloading). The letter's own sound is added by the caller. */
export const TRACE_AUDIO_KEYS = [
  'instruction.trace-intro', 'instruction.trace-hint-start', 'instruction.trace-hint-follow', 'instruction.trace-hint-more',
  'instruction.trace-hint-arrow', 'instruction.trace-done', 'instruction.trace-showme', 'instruction.label-trace',
  'instruction.label-show-me', 'instruction.label-trace-again', 'instruction.label-done',
] as const;

const dist = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Points along a polyline no further than `step` apart (corners kept), so a fast swipe with few samples is still checked. */
export function densify(points: readonly Point[], step: number): Point[] {
  const out: Point[] = [];
  points.forEach((p, i) => {
    const prev = points[i - 1];
    if (prev) {
      const n = Math.ceil(dist(prev, p) / step);
      for (let k = 1; k < n; k++) out.push([prev[0] + ((p[0] - prev[0]) * k) / n, prev[1] + ((p[1] - prev[1]) * k) / n]);
    }
    out.push(p);
  });
  return out;
}

export function pathLength(points: readonly Point[]): number {
  return points.slice(1).reduce((sum, p, i) => sum + dist(points[i] as Point, p), 0);
}

function cumulative(ref: readonly Point[]): number[] {
  const cum = [0];
  for (let i = 1; i < ref.length; i++) cum.push((cum[i - 1] as number) + dist(ref[i - 1] as Point, ref[i] as Point));
  return cum;
}

function nearestIn(p: Point, ref: readonly Point[], from: number, to: number): { d: number; at: number } {
  let best = { d: Infinity, at: from };
  for (let j = from; j <= to; j++) {
    const d = dist(p, ref[j] as Point);
    if (d < best.d) best = { d, at: j };
  }
  return best;
}

const verdict = (reason: TraceReason, coverage: number, onPath: number): StrokeVerdict => ({ accepted: reason === 'ok', reason, coverage, onPath });

function evaluateDot(stroke: LetterStroke, trail: readonly Point[]): StrokeVerdict {
  const hit = trail.some((p) => dist(p, stroke.start) <= TRACE.DOT_RADIUS);
  return hit ? verdict('ok', 1, 1) : verdict('start', 0, 0);
}

/**
 * Is this trail (the points of one finger-down to finger-up gesture, in order) an acceptable trace of the stroke?
 * It must start near the start dot, stay inside the corridor for most of its length, and reach most of the guide in order.
 * Order matters: a trace that goes the other way starts at the wrong end and fails on `start`.
 */
export function evaluateStroke(stroke: LetterStroke, trail: readonly Point[]): StrokeVerdict {
  const first = trail[0];
  if (!first) return verdict('start', 0, 0);
  if (stroke.dot) return evaluateDot(stroke, trail);
  if (dist(first, stroke.start) > TRACE.START_TOLERANCE) return verdict('start', 0, 0);
  const ref = densify(stroke.points, TRACE.STEP);
  const cum = cumulative(ref);
  const total = cum[cum.length - 1] as number;
  const dense = densify(trail, TRACE.STEP * 1.5);
  let progress = 0;
  let on = 0;
  for (const p of dense) {
    if (nearestIn(p, ref, 0, ref.length - 1).d <= TRACE.CORRIDOR) on++;
    let hi = progress;
    while (hi + 1 < ref.length && (cum[hi + 1] as number) - (cum[progress] as number) <= TRACE.LOOKAHEAD) hi++;
    const near = nearestIn(p, ref, progress, hi);
    if (near.d <= TRACE.CORRIDOR) progress = near.at;
  }
  const onPath = on / dense.length;
  const coverage = (cum[progress] as number) / total;
  if (onPath < TRACE.ON_PATH_MIN) return verdict('off', coverage, onPath);
  if (coverage < TRACE.COVERAGE_MIN) {
    const wrongWay = coverage < TRACE.WRONG_WAY_COVERAGE && pathLength(trail) >= total * 0.4;
    return verdict(wrongWay ? 'direction' : 'short', coverage, onPath);
  }
  return verdict('ok', coverage, onPath);
}

/** Where a child is in one letter: the stroke to write next, and whether they have written every stroke. */
export interface TraceProgress { readonly index: number; readonly done: boolean }

export const START_TRACE: TraceProgress = { index: 0, done: false };

/** Applies one finished gesture: an accepted stroke moves on (or finishes the letter), anything else changes nothing. */
export function submitTrail(glyph: LetterGlyph, progress: TraceProgress, trail: readonly Point[]): { progress: TraceProgress; verdict: StrokeVerdict } {
  const stroke = glyph.strokes[progress.index];
  if (!stroke || progress.done) return { progress, verdict: verdict('ok', 1, 1) };
  const v = evaluateStroke(stroke, trail);
  if (!v.accepted) return { progress, verdict: v };
  const next = progress.index + 1;
  return { progress: next >= glyph.strokes.length ? { index: progress.index, done: true } : { index: next, done: false }, verdict: v };
}

/** A grapheme that is one lowercase letter a to z (not a sound spelled with several letters, not a suffix): it can be traced. */
export function traceLetter(g: Pick<Grapheme, 'kind' | 'display'>): string | undefined {
  return g.kind !== 'morpheme' && /^[a-z]$/.test(g.display) && strokesFor(g.display) ? g.display : undefined;
}

/** Point `fraction` (0..1) of the way along a polyline, and the direction of travel there (radians), for the arrow and the demo. */
export function pointAlong(points: readonly Point[], fraction: number): { at: Point; angle: number } {
  const total = pathLength(points);
  let want = Math.max(0, Math.min(1, fraction)) * total;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point; const b = points[i] as Point;
    const seg = dist(a, b);
    if (want <= seg || i === points.length - 1) {
      const t = seg === 0 ? 0 : Math.min(1, want / seg);
      return { at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    want -= seg;
  }
  const only = points[0] as Point;
  return { at: only, angle: 0 };
}

/** The first `fraction` (0..1) of a polyline, as points (for the "Show me" drawing). */
export function partialPath(points: readonly Point[], fraction: number): Point[] {
  const f = Math.max(0, Math.min(1, fraction));
  if (f >= 1) return [...points];
  const head = pointAlong(points, f).at;
  const want = f * pathLength(points);
  const out: Point[] = [];
  let run = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i] as Point;
    if (i > 0) run += dist(points[i - 1] as Point, p);
    if (i > 0 && run >= want) break;
    out.push(p);
  }
  out.push(head);
  return out;
}

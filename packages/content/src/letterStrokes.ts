/**
 * Stroke data for the 26 lowercase print letters, in the plain UK infant print style children learn first: no entry or exit
 * flicks, round letters start at the top right and go anticlockwise, tall letters start at the top and go down.
 *
 * Coordinates are normalised to a 0..100 box, x to the right and y DOWN (SVG order). Guide lines used throughout:
 * ascender top y=10, x-height top y=38, baseline y=76, descender bottom y=98, letters centred around x=50.
 * Each stroke is a polyline in drawing order; `start` is its first point (where the green dot goes). A stroke with
 * `dot: true` (the dot of i and j) is a single tap, not a line.
 */
export type Point = readonly [x: number, y: number];

export interface LetterStroke {
  /** Where the child starts this stroke (always the first point). */
  readonly start: Point;
  readonly points: readonly Point[];
  /** A dot (i, j): one tap near `start`, not a line. */
  readonly dot?: true;
}

export interface LetterGlyph {
  readonly letter: string;
  /** In the order they are written. */
  readonly strokes: readonly LetterStroke[];
}

const round = (n: number): number => Math.round(n * 10) / 10;

/** Points on an ellipse. Angles in degrees, mathematical sense (0 = right, 90 = top, 180 = left), so the sweep from a0 to a1
 * is anticlockwise on screen when a1 > a0 and clockwise when a1 < a0. */
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): Point[] {
  const steps = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 12));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
    return [round(cx + rx * Math.cos(a)), round(cy - ry * Math.sin(a))] as const;
  });
}

const stroke = (points: readonly Point[]): LetterStroke => ({ start: points[0] as Point, points });
const line = (...pts: Point[]): LetterStroke => stroke(pts);
const dot = (x: number, y: number): LetterStroke => ({ start: [x, y], points: [[x, y]], dot: true });

/** The round body shared by a, d, g, q (and o): starts top right, anticlockwise. */
const BODY = { cx: 50, cy: 57, rx: 24, ry: 19 } as const;
const body = (from: number, to: number): Point[] => arc(BODY.cx, BODY.cy, BODY.rx, BODY.ry, from, to);
/** The bowl of b and p: starts on the stem, goes up and round clockwise. */
const bowl = (): Point[] => arc(54, 57, 22, 19, 180, -170);
/** The arch of h, n, m: starts on the stem about a third of the way down, goes up and over. */
const arch = (x0: number, x1: number): Point[] => [[x0, 52], ...arc((x0 + x1) / 2, 56, (x1 - x0) / 2, 16, 170, 0).slice(1), [x1, 76]];

const GLYPHS: readonly LetterGlyph[] = [
  { letter: 'a', strokes: [stroke(body(60, 420)), line([74, 38], [74, 76])] },
  { letter: 'b', strokes: [line([32, 10], [32, 76]), stroke(bowl())] },
  { letter: 'c', strokes: [stroke(body(45, 315))] },
  { letter: 'd', strokes: [stroke(body(60, 420)), line([74, 10], [74, 76])] },
  { letter: 'e', strokes: [stroke([[26, 57], [74, 57], ...body(0, 320).slice(1)])] },
  { letter: 'f', strokes: [stroke([...arc(58, 26, 14, 14, 30, 180), [44, 76]]), line([30, 38], [62, 38])] },
  { letter: 'g', strokes: [stroke(body(60, 420)), stroke([[74, 38], [74, 80], ...arc(60, 84, 14, 12, 0, -150).slice(1)])] },
  { letter: 'h', strokes: [line([32, 10], [32, 76]), stroke(arch(32, 66))] },
  { letter: 'i', strokes: [line([50, 38], [50, 76]), dot(50, 22)] },
  { letter: 'j', strokes: [stroke([[50, 38], [50, 84], ...arc(40, 86, 10, 10, 0, -140).slice(1)]), dot(50, 22)] },
  { letter: 'k', strokes: [line([34, 10], [34, 76]), line([66, 38], [34, 60]), line([44, 53], [68, 76])] },
  { letter: 'l', strokes: [line([50, 10], [50, 76])] },
  { letter: 'm', strokes: [line([24, 38], [24, 76]), stroke(arch(24, 48)), stroke(arch(48, 72))] },
  { letter: 'n', strokes: [line([32, 38], [32, 76]), stroke(arch(32, 66))] },
  { letter: 'o', strokes: [stroke(body(80, 440))] },
  { letter: 'p', strokes: [line([32, 38], [32, 98]), stroke(bowl())] },
  { letter: 'q', strokes: [stroke(body(60, 420)), line([74, 38], [74, 98])] },
  { letter: 'r', strokes: [line([36, 38], [36, 76]), stroke([[36, 56], ...arc(50, 54, 14, 14, 170, 60).slice(1)])] },
  // Two smooth bowls joined by the spine: anticlockwise over the top from the right, across, clockwise round the bottom.
  { letter: 's', strokes: [stroke([...arc(50, 47.5, 18, 9.5, 30, 200), ...arc(50, 66.5, 18, 9.5, 20, -160)])] },
  { letter: 't', strokes: [line([46, 16], [46, 76]), line([32, 38], [62, 38])] },
  { letter: 'u', strokes: [stroke([[30, 38], [30, 56], ...arc(50, 56, 20, 18, 180, 360).slice(1)]), line([70, 38], [70, 76])] },
  { letter: 'v', strokes: [line([30, 38], [50, 76], [70, 38])] },
  { letter: 'w', strokes: [line([20, 38], [34, 76], [50, 44], [66, 76], [80, 38])] },
  { letter: 'x', strokes: [line([32, 38], [68, 76]), line([68, 38], [32, 76])] },
  { letter: 'y', strokes: [line([30, 38], [50, 76]), line([70, 38], [40, 96])] },
  { letter: 'z', strokes: [line([32, 38], [68, 38], [32, 76], [68, 76])] },
];

export const LETTER_STROKES: ReadonlyMap<string, LetterGlyph> = new Map(GLYPHS.map((g) => [g.letter, g]));

/** The glyph for a single lowercase letter a to z, or undefined for anything else. */
export function strokesFor(letter: string): LetterGlyph | undefined {
  return LETTER_STROKES.get(letter);
}

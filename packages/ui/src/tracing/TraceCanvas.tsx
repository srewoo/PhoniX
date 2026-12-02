import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { LetterGlyph, LetterStroke, Point } from '@phonix/content';
import { partialPath, pointAlong, type TraceProgress } from './traceLogic';
import { DEMO_GAP_S, DEMO_STROKE_S, type Demo } from './useTraceDemo';

const toPath = (pts: readonly Point[]): string => pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
const offsetLabel = (s: Point): Point => [Math.max(6, Math.min(94, s[0] - 7)), Math.max(7, s[1] - 7)];

function Arrow({ stroke }: { readonly stroke: LetterStroke }) {
  if (stroke.dot) return null;
  const { at, angle } = pointAlong(stroke.points, 0.12);
  return <path className="trace__arrow" d="M-3.4 -3.4 L3.4 0 L-3.4 3.4 Z" transform={`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)}) rotate(${((angle * 180) / Math.PI).toFixed(0)})`} />;
}

function StartMark({ stroke, number, many }: { readonly stroke: LetterStroke; readonly number: number; readonly many: boolean }) {
  const [lx, ly] = offsetLabel(stroke.start);
  return (
    <g>
      <circle className="trace__start" cx={stroke.start[0]} cy={stroke.start[1]} r={stroke.dot ? 5.5 : 3.8} data-testid="trace-start" />
      {many && <text className="trace__num" x={lx} y={ly + 2} textAnchor="middle">{number}</text>}
    </g>
  );
}

interface Props {
  readonly glyph: LetterGlyph;
  readonly progress: TraceProgress;
  readonly demo: Demo;
  readonly label: string;
  /** The finished gesture, in 0..100 box coordinates. */
  readonly onGesture: (trail: readonly Point[]) => void;
  /** Called when a gesture begins (the panel clears its message and any "Show me"). */
  readonly onBegin: () => void;
  readonly trail: readonly Point[];
  readonly setTrail: (t: readonly Point[]) => void;
}

function demoLayer(glyph: LetterGlyph, demo: Demo) {
  if (demo.mode !== 'playing') return null;
  const per = DEMO_STROKE_S + DEMO_GAP_S;
  return glyph.strokes.map((s, i) => {
    const frac = Math.max(0, Math.min(1, (demo.seconds - i * per) / DEMO_STROKE_S));
    if (frac <= 0) return null;
    const head = pointAlong(s.points, frac).at;
    return (
      <g key={i}>
        {!s.dot && <path className="trace__demo" d={toPath(partialPath(s.points, frac))} />}
        {frac < 1 && <circle className="trace__finger" cx={head[0]} cy={head[1]} r={4.6} />}
        {s.dot && <circle className="trace__demo-dot" cx={s.start[0]} cy={s.start[1]} r={4} />}
      </g>
    );
  });
}

/** The drawing surface: faint guide, green start dot, arrow, numbers, and the child's own trail. Pointer events cover touch, mouse and pen. */
export function TraceCanvas({ glyph, progress, demo, label, onGesture, onBegin, trail, setTrail }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const active = useRef<{ id: number; pts: Point[] } | null>(null);
  const [drawing, setDrawing] = useState(false);
  const many = glyph.strokes.length > 1;
  const at = (e: ReactPointerEvent): Point => {
    const r = (svg.current as SVGSVGElement).getBoundingClientRect();
    return [((e.clientX - r.left) / (r.width || 1)) * 100, ((e.clientY - r.top) / (r.height || 1)) * 100];
  };
  const down = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (active.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not every environment can capture; the drawing still works */ }
    onBegin();
    active.current = { id: e.pointerId, pts: [at(e)] };
    setTrail(active.current.pts); setDrawing(true);
  };
  const move = (e: ReactPointerEvent<SVGSVGElement>) => {
    const a = active.current;
    if (!a || a.id !== e.pointerId) return;
    a.pts = [...a.pts, at(e)];
    setTrail(a.pts);
  };
  const end = (e: ReactPointerEvent<SVGSVGElement>) => {
    const a = active.current;
    if (!a || a.id !== e.pointerId) return;
    active.current = null; setDrawing(false);
    onGesture([...a.pts, at(e)]);
  };
  const stat = demo.mode === 'static';
  return (
    <svg ref={svg} className={`trace__svg ${drawing ? 'is-drawing' : ''}`} viewBox="0 0 100 100" role="img" aria-label={label}
      onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      <line className="trace__rule" x1="4" x2="96" y1="38" y2="38" /><line className="trace__rule trace__rule--base" x1="4" x2="96" y1="76" y2="76" />
      {glyph.strokes.map((s, i) => {
        const done = progress.done || i < progress.index;
        const current = !progress.done && i === progress.index;
        return s.dot
          ? <circle key={i} className={`trace__guide-dot ${done ? 'is-done' : ''}`} cx={s.start[0]} cy={s.start[1]} r={4.5} />
          : <path key={i} className={`trace__guide ${done ? 'is-done' : current ? 'is-now' : ''}`} d={toPath(s.points)} />;
      })}
      {demoLayer(glyph, demo)}
      {!progress.done && glyph.strokes.map((s, i) => {
        if (i === progress.index || stat) return <g key={`m${i}`}><StartMark stroke={s} number={i + 1} many={many} /><Arrow stroke={s} /></g>;
        if (!many || i < progress.index) return null;
        const [lx, ly] = offsetLabel(s.start);
        return <text key={`m${i}`} className="trace__num trace__num--later" x={lx} y={ly + 2} textAnchor="middle">{i + 1}</text>;
      })}
      {trail.length > 0 && <path className="trace__trail" d={trail.length === 1 ? `${toPath(trail)} l0.1 0` : toPath(trail)} />}
    </svg>
  );
}

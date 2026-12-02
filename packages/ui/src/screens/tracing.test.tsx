import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { Level } from '@phonix/core';
import { strokesFor, type Point } from '@phonix/content';
import { renderApp } from '../test/harness';
import { densify } from '../tracing/traceLogic';
import { TRACE_RESET_MS } from '../tracing/TracePanel';
import { lessonAudioKeys } from '../state/lessonAudio';
import { findUnit } from '@phonix/content';

async function meet(unitId: string, level: Level = 'intermediate') {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01' }),
  });
  await app.user.click(await screen.findByRole('button', { name: /ava/i }));
  await act(() => app.store.getState().startLesson(unitId));
  if (app.store.getState().lesson?.step === 'speed') await act(() => app.store.getState().advance());
  return app;
}

/** The canvas, with a 100 x 100 pixel box so client coordinates are the stroke coordinates. */
async function openTrace(app: Awaited<ReturnType<typeof meet>>, letter: string) {
  await app.user.click(screen.getByRole('button', { name: `Trace the letter ${letter}` }));
  const svg = screen.getByRole('img', { name: new RegExp(`Tracing area for the letter ${letter}`) });
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0, toJSON: () => ({}) });
  return svg;
}

function drag(svg: Element, pts: readonly Point[], pointerType = 'touch') {
  const init = (p: Point) => ({ clientX: p[0], clientY: p[1], pointerId: 1, pointerType, button: 0, isPrimary: true });
  fireEvent.pointerDown(svg, init(pts[0] as Point));
  for (const p of pts.slice(1, -1)) fireEvent.pointerMove(svg, init(p));
  fireEvent.pointerUp(svg, init(pts[pts.length - 1] as Point));
}
const along = (letter: string, i: number): Point[] => densify(strokesFor(letter)!.strokes[i]!.points, 3);

/** jsdom has no PointerEvent: a MouseEvent that also carries the pointer fields is enough for the handlers. */
class TestPointerEvent extends MouseEvent {
  readonly pointerId: number; readonly pointerType: string;
  constructor(type: string, init: MouseEventInit & { pointerId?: number; pointerType?: string } = {}) {
    super(type, init); this.pointerId = init.pointerId ?? 1; this.pointerType = init.pointerType ?? 'mouse';
  }
}
vi.stubGlobal('PointerEvent', TestPointerEvent);
afterEach(() => { vi.unstubAllGlobals(); vi.stubGlobal('PointerEvent', TestPointerEvent); });

describe('Trace it on the meet card', () => {
  it('is offered for single lowercase letters, not for digraphs or split digraphs', async () => {
    await meet('w1-u01');
    expect(screen.getAllByRole('button', { name: /^Trace the letter [a-z]$/ }).length).toBeGreaterThan(0);
    document.body.innerHTML = '';
    await meet('w3-u01'); // sh
    expect(screen.queryByRole('button', { name: /^Trace the letter/ })).toBeNull();
  });
  it('Basic gets the ✍️ icon and says the label; it is the same real button', async () => {
    await meet('w1-u01', 'basic');
    const btn = screen.getAllByRole('button', { name: /^Trace the letter/ })[0] as HTMLElement;
    expect(btn).toHaveTextContent('✍️');
    expect(btn).toHaveTextContent('Trace it');
  });
  it('opens a panel with the canvas (labelled for assistive tech), Show me and Done; it blocks nothing', async () => {
    const app = await meet('w1-u01');
    const svg = await openTrace(app, 's');
    expect(screen.getByRole('heading', { name: 'Trace the letter s' })).toHaveFocus();
    expect(svg.getAttribute('aria-label')).toMatch(/optional/);
    expect(screen.getByRole('button', { name: /show me/i })).toBeInTheDocument();
    expect(screen.getByTestId('trace-start')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /i am ready to play/i })).toBeEnabled();
  });
  it('a correct trace of s finishes the letter: praise, the letter sound, then Trace again / Done', async () => {
    const app = await meet('w1-u01');
    const svg = await openTrace(app, 's');
    drag(svg, along('s', 0));
    await waitFor(() => expect(app.audio.played).toEqual(expect.arrayContaining(['instruction.trace-done', 'phoneme.s'])));
    expect(app.audio.played.indexOf('instruction.trace-done')).toBeLessThan(app.audio.played.lastIndexOf('phoneme.s'));
    expect(screen.getByText(/you wrote it/i)).toBeInTheDocument();
    expect(app.audio.sfxPlayed).toContain('right');
    expect(screen.getByRole('button', { name: /trace again/i })).toBeInTheDocument();
    await app.user.click(screen.getByRole('button', { name: /trace again/i }));
    expect(screen.queryByText(/you wrote it/i)).toBeNull();
    expect(screen.getByRole('button', { name: /show me/i })).toBeInTheDocument();
  });
  it('t has two strokes, numbered: the stem first, then the bar', async () => {
    const app = await meet('w1-u01');
    const svg = await openTrace(app, 't');
    expect(svg.querySelectorAll('.trace__num').length).toBe(2);
    drag(svg, along('t', 1)); // the bar first: starts away from the dot
    expect(screen.getByText('Start at the green dot.')).toBeInTheDocument();
    drag(svg, along('t', 0));
    expect(screen.queryByText(/you wrote it/i)).toBeNull();
    expect(svg.querySelectorAll('.trace__guide.is-done').length).toBe(1);
    drag(svg, along('t', 1));
    expect(screen.getByText(/you wrote it/i)).toBeInTheDocument();
  });
  it('an off-path trace resets that stroke with a spoken hint, and nothing is scored or lost', async () => {
    const app = await meet('w1-u01');
    const svg = await openTrace(app, 's');
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const before = JSON.stringify(app.store.getState().lesson);
    drag(svg, along('s', 0).map((p): Point => [p[0] + 35, p[1]]));
    expect(app.audio.played).toContain('instruction.trace-hint-start');
    expect(app.audio.sfxPlayed).toContain('gentle');
    expect(svg.querySelector('.trace__trail')).not.toBeNull();
    act(() => { vi.advanceTimersByTime(TRACE_RESET_MS + 50); });
    expect(svg.querySelector('.trace__trail')).toBeNull();
    expect(JSON.stringify(app.store.getState().lesson)).toBe(before);
    vi.useRealTimers();
  });
  it('lifting early says keep going; going the wrong way round says follow the arrow', async () => {
    const app = await meet('w1-u01');
    const svg = await openTrace(app, 's');
    drag(svg, along('s', 0).slice(0, 12));
    expect(app.audio.played).toContain('instruction.trace-hint-more');
    drag(svg, along('s', 0).reverse());
    expect(app.audio.played).toContain('instruction.trace-hint-start');
  });
  it('works with mouse and pen, and ignores a right mouse button', async () => {
    const app = await meet('w1-u01');
    const svg = await openTrace(app, 's');
    fireEvent.pointerDown(svg, { clientX: 70, clientY: 44, pointerId: 2, pointerType: 'mouse', button: 2 });
    expect(svg.querySelector('.trace__trail')).toBeNull();
    drag(svg, along('s', 0), 'pen');
    expect(screen.getByText(/you wrote it/i)).toBeInTheDocument();
  });
  it('Show me demonstrates (animated), and with reduced motion shows the strokes statically in order', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }));
    const app = await meet('w1-u01');
    await openTrace(app, 't');
    await app.user.click(screen.getByRole('button', { name: /show me/i }));
    expect(app.audio.played).toContain('instruction.trace-showme');
    await waitFor(() => expect(document.querySelector('.trace__finger')).not.toBeNull());
  });
  it('with prefers-reduced-motion there is no animation: all strokes numbered with their start dots at once', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: /reduce/.test(q), media: q, addEventListener: () => undefined, removeEventListener: () => undefined }));
    const app = await meet('w1-u01');
    const svg = await openTrace(app, 't');
    await app.user.click(screen.getByRole('button', { name: /show me/i }));
    expect(screen.getByText('Write the strokes in order: 1, 2.')).toBeInTheDocument();
    expect(svg.querySelectorAll('[data-testid="trace-start"]').length).toBe(2);
    expect(svg.querySelectorAll('.trace__arrow').length).toBe(2);
    expect(svg.querySelector('.trace__finger')).toBeNull();
  });
  it('Done and Escape close the panel and give focus back to Trace it', async () => {
    const app = await meet('w1-u01');
    await openTrace(app, 's');
    await app.user.click(screen.getByRole('button', { name: /^done$/i }));
    expect(screen.queryByRole('heading', { name: /trace the letter/i })).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Trace the letter s' })).toHaveFocus());
    await openTrace(app, 's');
    await app.user.keyboard('{Escape}');
    expect(screen.queryByRole('heading', { name: /trace the letter/i })).toBeNull();
  });
  it('the canvas stops the page scrolling while tracing (touch-action none), and the SVG is resolution independent', () => {
    const css = readFileSync(resolve(process.cwd(), 'packages/ui/src/tracing/trace.css'), 'utf8');
    expect(css).toMatch(/\.trace__svg[^}]*touch-action:\s*none/);
    expect(css).toMatch(/\.trace__svg[^}]*width:\s*min\(100%/);
    expect(css).toMatch(/aspect-ratio:\s*1/);
  });
  it('every tracing clip is preloaded for a unit with single letters, and none for a digraph unit', () => {
    const keys = (id: string) => { const u = findUnit(id)!.unit; return lessonAudioKeys(u, { unitId: id, step: 'meet', speed: [], warmup: [], hunt: [], meaning: [], check: [], log: [], startedAt: 1 } as never); };
    for (const k of ['instruction.trace-intro', 'instruction.trace-hint-start', 'instruction.trace-done', 'instruction.label-trace']) {
      expect(keys('w1-u01')).toContain(k);
      expect(keys('w3-u01')).not.toContain(k);
    }
  });
});

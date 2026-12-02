import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { INSTRUCTIONS } from '@phonix/content';
import { FakeAudio } from '../audio/fakes';
import { guided, guideBus, isGuideLine } from '../state/guideBus';
import { renderApp } from '../test/harness';
import { BUBBLE_CAP_MS, BUBBLE_LINGER_MS, BUBBLE_MAX, ENCOURAGE_MS, HAPPY_MS, OwlGuide, truncateBubble } from './OwlGuide';


const bubble = () => screen.getByTestId('owl-bubble');
const owl = () => screen.getByTestId('owl-guide').querySelector('svg') as SVGElement;
const never = () => new Promise<void>(() => undefined);

describe('truncateBubble', () => {
  it('keeps short lines and cuts long ones at a word with an ellipsis', () => {
    expect(truncateBubble('Faster!')).toBe('Faster!');
    const long = INSTRUCTIONS['instruction.sound-slide'] as string;
    expect(long.length).toBeGreaterThan(BUBBLE_MAX);
    const cut = truncateBubble(long);
    expect(cut.length).toBeLessThanOrEqual(BUBBLE_MAX);
    expect(cut.endsWith('…')).toBe(true);
    expect(long.startsWith(cut.slice(0, -1))).toBe(true);
    expect(cut).not.toMatch(/\s…$/);
  });
});

describe('guided audio', () => {
  it('tells the guide about instruction lines, not button labels, words or sounds, and changes nothing about the audio', async () => {
    const fake = new FakeAudio();
    const audio = guided(fake);
    const seen: string[] = [];
    const off = guideBus.subscribe((e) => seen.push(e.kind === 'say' ? e.key : e.mood));
    await audio.play('instruction.speed');
    await audio.play('instruction.label-skip');
    await audio.play('word.cat');
    await audio.play('phoneme.s');
    audio.sfx('right'); audio.sfx('gentle'); audio.sfx('done'); audio.sfx('tap');
    off();
    expect(seen).toEqual(['instruction.speed', 'right', 'wrong', 'right']);
    expect(fake.played).toEqual(['instruction.speed', 'instruction.label-skip', 'word.cat', 'phoneme.s']);
    expect(fake.sfxPlayed).toEqual(['right', 'gentle', 'done', 'tap']);
    expect(isGuideLine('instruction.nope-not-a-key')).toBe(false);
  });
});

describe('OwlGuide', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('shows a speech bubble while an instruction plays, then lets go after a moment', async () => {
    render(<OwlGuide />);
    expect(bubble()).toHaveAttribute('data-text', '');
    expect(owl()).toHaveClass('owl--idle');
    let done!: () => void;
    const played = new Promise<void>((r) => { done = r; });
    act(() => guideBus.emit({ kind: 'say', key: 'instruction.speed', done: played }));
    expect(bubble()).toHaveAttribute('data-text', INSTRUCTIONS['instruction.speed']);
    expect(bubble()).toHaveClass('is-on');
    expect(owl()).toHaveClass('owl--speaking');
    await act(async () => { done(); await played; });
    expect(bubble()).toHaveClass('is-on');
    act(() => { vi.advanceTimersByTime(BUBBLE_LINGER_MS + 10); });
    expect(bubble()).not.toHaveClass('is-on');
    expect(owl()).toHaveClass('owl--idle');
  });

  it('a newer line replaces the older one, and the older clip ending does not hide the newer bubble', async () => {
    render(<OwlGuide />);
    let first!: () => void;
    const p1 = new Promise<void>((r) => { first = r; });
    act(() => guideBus.emit({ kind: 'say', key: 'instruction.speed', done: p1 }));
    act(() => guideBus.emit({ kind: 'say', key: 'instruction.speed-faster', done: never() }));
    expect(bubble()).toHaveAttribute('data-text', 'Faster!');
    await act(async () => { first(); await p1; });
    act(() => { vi.advanceTimersByTime(BUBBLE_LINGER_MS + 10); });
    expect(bubble()).toHaveAttribute('data-text', 'Faster!');
    act(() => { vi.advanceTimersByTime(BUBBLE_CAP_MS); });
    expect(bubble()).not.toHaveClass('is-on');
  });

  it('truncates long lines in the bubble', () => {
    render(<OwlGuide />);
    act(() => guideBus.emit({ kind: 'say', key: 'instruction.sound-slide', done: Promise.resolve() }));
    expect((bubble().getAttribute('data-text') as string).length).toBeLessThanOrEqual(BUBBLE_MAX);
  });

  it('is happy on a right answer and encouraging on a gentle try-again, then neutral again', () => {
    render(<OwlGuide />);
    act(() => guideBus.emit({ kind: 'mood', mood: 'right' }));
    expect(owl()).toHaveClass('owl--happy');
    act(() => { vi.advanceTimersByTime(HAPPY_MS + 10); });
    expect(owl()).toHaveClass('owl--idle');
    act(() => guideBus.emit({ kind: 'mood', mood: 'wrong' }));
    expect(owl()).toHaveClass('owl--encourage');
    expect(owl().querySelector('path[d^="M40 34"]')).not.toBeNull(); // raised brows: a shape cue, not only a tilt
    act(() => { vi.advanceTimersByTime(ENCOURAGE_MS + 10); });
    expect(owl()).toHaveClass('owl--idle');
  });

  it('a reaction shows over the speaking face, and speaking comes back if a line is still up', () => {
    render(<OwlGuide />);
    act(() => guideBus.emit({ kind: 'say', key: 'instruction.speed', done: never() }));
    act(() => guideBus.emit({ kind: 'mood', mood: 'right' }));
    expect(owl()).toHaveClass('owl--happy');
    act(() => { vi.advanceTimersByTime(HAPPY_MS + 10); });
    expect(owl()).toHaveClass('owl--speaking');
  });

  it('is invisible to assistive tech: the owl and the bubble are aria-hidden, and the line is not in the DOM as text', () => {
    render(<OwlGuide />);
    act(() => guideBus.emit({ kind: 'say', key: 'instruction.speed', done: Promise.resolve() }));
    expect(bubble()).toHaveAttribute('aria-hidden', 'true');
    expect(owl()).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByText(INSTRUCTIONS['instruction.speed'] as string)).toBeNull();
    expect(screen.getByTestId('owl-guide').textContent).toBe('');
  });

  it('stops listening when it unmounts', () => {
    const { unmount } = render(<OwlGuide />);
    unmount();
    expect(() => act(() => guideBus.emit({ kind: 'mood', mood: 'right' }))).not.toThrow();
  });

  it('does not bob under reduced motion: the nod is a short CSS animation (two nods, no loop) that the global reduced-motion rule removes', () => {
    const css = readFileSync(resolve(process.cwd(), 'packages/ui/src/components/Owl.css'), 'utf8');
    const base = readFileSync(resolve(process.cwd(), 'packages/ui/src/styles/base.css'), 'utf8');
    expect(css).toMatch(/\.owl--speaking\s*\{[^}]*animation:[^}]*\b2;/);
    // The only loop is the idle blink, and it exists only where motion is allowed.
    expect(css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}\n/, '')).not.toMatch(/infinite/);
    expect(css).toMatch(/prefers-reduced-motion: no-preference\) \{[\s\S]*\.owl--idle \.owl__eyes[^}]*infinite/);
    expect(base).toMatch(/prefers-reduced-motion: reduce[\s\S]*animation-duration:\s*0\.01ms !important/);
  });
});

describe('the guide in a lesson', () => {
  async function start(unitId: string, level: 'basic' | 'intermediate') {
    const app = await renderApp(undefined, {
      seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01' }),
    });
    await app.user.click(await screen.findByRole('button', { name: /ava/i }));
    await act(() => app.store.getState().startLesson(unitId));
    return app;
  }
  it('sits in the lesson header and echoes the instruction that plays through the app audio', async () => {
    await start('w1-u01', 'intermediate');
    const header = document.querySelector('.lesson__top') as HTMLElement;
    expect(header.querySelector('[data-testid="owl-guide"]')).not.toBeNull();
    await waitFor(() => expect(header.querySelector('[data-testid="owl-bubble"]')).toHaveAttribute('data-text', expect.stringMatching(/\S/)));
  });
  it('is not shown on a Listening Land intro, where the big owl is already talking', async () => {
    const app = await start('w0-u01', 'basic');
    expect(app.store.getState().lesson?.step).toBe('meet');
    expect(document.querySelector('[data-testid="owl-guide"]')).toBeNull();
    expect(document.querySelector('.listen-intro .owl')).not.toBeNull();
  });
});

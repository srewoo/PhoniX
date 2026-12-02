import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FakeAudio } from '../audio/fakes';
import { WordWithSoundButtons } from './SoundButtons';

const kinds = (c: HTMLElement) => [...c.querySelectorAll('.sbtn__mark')].map((n) => [...n.classList].find((k) => k.startsWith('sbtn__mark--'))?.slice(12));

describe('WordWithSoundButtons marks', () => {
  it('draws a dot per single letter and a dash per multi-letter sound', () => {
    const { container } = render(<WordWithSoundButtons word="chip" />);
    expect(kinds(container)).toEqual(['dash', 'dot', 'dot']);
    expect(container.querySelectorAll('.sbtn__letter')).toHaveLength(3);
    expect([...container.querySelectorAll('.sbtn__letter')].map((n) => n.textContent)).toEqual(['ch', 'i', 'p']);
  });
  it('uses a dash for ck and igh', () => {
    expect(kinds(render(<WordWithSoundButtons word="duck" />).container)).toEqual(['dot', 'dot', 'dash']);
    expect(kinds(render(<WordWithSoundButtons word="night" />).container)).toEqual(['dot', 'dash', 'dot']);
  });
  it('joins a split digraph with an arc one row below, keeping the consonant its own dot', () => {
    const { container } = render(<WordWithSoundButtons word="cake" />);
    expect(kinds(container)).toEqual(['dot', 'arc', 'dot']);
    const arc = container.querySelector<HTMLElement>('.sbtn__mark--arc')!;
    expect(arc.style.gridColumn).toBe('2 / 5');
    expect(arc.style.gridRow).toBe('3');
    const dots = [...container.querySelectorAll<HTMLElement>('.sbtn__mark--dot')];
    expect(dots.map((d) => d.style.gridRow)).toEqual(['2', '2']);
    expect([...container.querySelectorAll('.sbtn__letter')].map((n) => n.textContent)).toEqual(['c', 'a', 'k', 'e']);
  });
  it('shows plain text when the word has no breakdown or the graphemes do not spell it', () => {
    expect(render(<WordWithSoundButtons word="zzzz" />).container.querySelector('.sbtn')).toBeNull();
    const bad = render(<WordWithSoundButtons word="cat" graphemes={['d', 'o', 'g']} />);
    expect(bad.container.querySelector('.sbtn')).toBeNull();
    expect(bad.container.textContent).toBe('cat');
  });
});

describe('WordWithSoundButtons static mode', () => {
  it('is decoration: marks are aria-hidden, no buttons, and the word stays readable to screen readers', () => {
    const { container } = render(<button><WordWithSoundButtons word="ship" /></button>);
    expect(screen.getByRole('button', { name: 'ship' })).toBeInTheDocument();
    expect(container.querySelectorAll('.sbtn__mark[aria-hidden="true"]')).toHaveLength(3);
    expect(container.querySelectorAll('button')).toHaveLength(1);
  });
});

describe('WordWithSoundButtons interactive mode', () => {
  it('makes every mark a button named for its sound, and plays that grapheme', async () => {
    const audio = new FakeAudio();
    render(<WordWithSoundButtons word="chip" audio={audio} />);
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Hear the word chip', 'ch sound', 'i sound', 'p sound']);
    await userEvent.click(screen.getByRole('button', { name: 'ch sound' }));
    await userEvent.click(screen.getByRole('button', { name: 'i sound' }));
    expect(audio.played).toEqual(['phoneme.ch', 'phoneme.ih']);
  });
  it('names a split digraph "a, consonant, e sound" and plays its sound', async () => {
    const audio = new FakeAudio();
    render(<WordWithSoundButtons word="cake" audio={audio} />);
    await userEvent.click(screen.getByRole('button', { name: 'a, consonant, e sound' }));
    expect(audio.played).toEqual(['phoneme.ay']);
  });
  it('plays the whole word when the word is tapped', async () => {
    const audio = new FakeAudio();
    render(<WordWithSoundButtons word="chip" audio={audio} />);
    await userEvent.click(screen.getByRole('button', { name: 'Hear the word chip' }));
    expect(audio.played).toEqual(['word.chip']);
  });
  it('works from the keyboard and lights the tapped mark', async () => {
    const audio = new FakeAudio();
    const { container } = render(<WordWithSoundButtons word="sat" audio={audio} />);
    const s = screen.getByRole('button', { name: 's sound' });
    s.focus();
    await userEvent.keyboard('{Enter}');
    expect(audio.played).toEqual(['phoneme.s']);
    expect(container.querySelector('.is-lit')).toBe(s);
  });
});

describe('WordWithSoundButtons hit areas', () => {
  it('every live mark carries the 44px hit-area class, including the arc; static marks do not', () => {
    const live = render(<WordWithSoundButtons word="cake" audio={new FakeAudio()} />).container;
    const marks = [...live.querySelectorAll('.sbtn__mark')];
    expect(marks).toHaveLength(3);
    for (const m of marks) expect(m.classList.contains('sbtn__mark--hit')).toBe(true);
    const still = render(<WordWithSoundButtons word="cake" />).container;
    for (const m of still.querySelectorAll('.sbtn__mark')) expect(m.classList.contains('sbtn__mark--hit')).toBe(false);
  });
  // The 44px hit areas and the drawn dot and dash sizes are asserted on real boxes in e2e (teaching.spec.ts): jsdom has no layout.
});

describe('WordWithSoundButtons focus colour', () => {
  const focused = (c: HTMLElement) => [...c.querySelectorAll('.sbtn__letter')].filter((n) => n.classList.contains('sbtn__letter--focus')).map((n) => n.textContent);
  it('colours the focus grapheme as a whole (sh), not letters that merely appear in it', () => {
    expect(focused(render(<WordWithSoundButtons word="ship" focus={['sh']} />).container)).toEqual(['sh']);
    expect(focused(render(<WordWithSoundButtons word="ship" focus={['s']} />).container)).toEqual([]);
    expect(focused(render(<WordWithSoundButtons word="sip" focus={['s']} />).container)).toEqual(['s']);
  });
  it('colours both halves of a split digraph and not the consonant between', () => {
    expect(focused(render(<WordWithSoundButtons word="cake" focus={['a_e']} />).container)).toEqual(['a', 'e']);
  });
  it('colours every focus grapheme, in live mode too, and nothing without a focus', () => {
    expect(focused(render(<WordWithSoundButtons word="chop" audio={new FakeAudio()} focus={['ch', 'p']} />).container)).toEqual(['ch', 'p']);
    expect(focused(render(<WordWithSoundButtons word="chop" />).container)).toEqual([]);
  });
});

describe('focus colour token', () => {
  const tokens = readFileSync(join(__dirname, '../styles/tokens.css'), 'utf8');
  const hex = (name: string) => tokens.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`))![1]!;
  const lum = (h: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
  it('passes WCAG AA (4.5:1) as text on every palette background a word can sit on', () => {
    for (const bg of ['cream', 'peach', 'butter', 'mint']) expect(ratio(hex('sound-focus'), hex(bg)), bg).toBeGreaterThanOrEqual(4.5);
  });
});

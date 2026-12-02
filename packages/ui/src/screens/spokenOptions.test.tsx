import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FakeAudio } from '../audio/fakes';
import type { Mark } from '../components/OptionGrid';
import { SpokenOptions } from './SpokenOptions';

const OPTIONS = ['this', 'that', 'thin'];

function setup(marks: Readonly<Record<string, Mark>> = {}, disabled = false) {
  const audio = new FakeAudio();
  const onPick = vi.fn();
  const view = render(<SpokenOptions options={OPTIONS} audio={audio} level="basic" marks={marks} disabled={disabled} onPick={onPick} />);
  const shape = (word: string) => screen.getByRole('radio', { name: word });
  const check = () => screen.getByRole('button', { name: /check/i });
  return { audio, onPick, shape, check, ...view };
}

describe('SpokenOptions: tap to hear and select, then Check (polish C4)', () => {
  it('a tap plays the word and selects the shape, without answering', async () => {
    const { audio, onPick, shape } = setup();
    await userEvent.click(shape('that'));
    expect(audio.played.at(-1)).toBe('word.that');
    expect(shape('that')).toHaveAttribute('aria-checked', 'true');
    expect(shape('this')).toHaveAttribute('aria-checked', 'false');
    expect(onPick).not.toHaveBeenCalled();
  });
  it('tapping another shape moves the selection and plays that word', async () => {
    const { audio, shape } = setup();
    await userEvent.click(shape('that'));
    await userEvent.click(shape('thin'));
    expect(audio.played.slice(-2)).toEqual(['word.that', 'word.thin']);
    expect(shape('thin')).toHaveAttribute('aria-checked', 'true');
    expect(shape('that')).toHaveAttribute('aria-checked', 'false');
  });
  it('the big Check button (icon and spoken label) confirms the selected shape', async () => {
    const { onPick, shape, check } = setup();
    expect(check()).toBeDisabled();
    expect(check()).toHaveTextContent('✓');
    await userEvent.click(shape('this'));
    await userEvent.click(check());
    expect(onPick.mock.calls).toEqual([['this']]);
  });
  it('the owl looks at the selected shape', async () => {
    const { container, shape } = setup();
    const owl = () => container.querySelector('.spoken__owl svg');
    expect(owl()?.getAttribute('data-gaze')).toBe('0');
    await userEvent.click(shape('this'));
    expect(owl()?.getAttribute('data-gaze')).toBe('-1');
    await userEvent.click(shape('thin'));
    expect(owl()?.getAttribute('data-gaze')).toBe('1');
  });
  it('keyboard: arrows move the selection (and say the word), Enter confirms', async () => {
    const { audio, onPick, shape } = setup();
    shape('this').focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(shape('that')).toHaveAttribute('aria-checked', 'true');
    expect(shape('that')).toHaveFocus();
    expect(audio.played.at(-1)).toBe('word.that');
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(shape('thin')).toHaveAttribute('aria-checked', 'true'); // wraps around
    await userEvent.keyboard('{Enter}');
    expect(onPick.mock.calls).toEqual([['thin']]);
  });
  it('a missed shape is dimmed, cannot be selected, and arrows skip it', async () => {
    const { shape } = setup({ that: 'wrong' });
    expect(shape('that')).toBeDisabled();
    shape('this').focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(shape('thin')).toHaveAttribute('aria-checked', 'true');
  });
  it('one shape is in the tab order (roving focus), and nothing confirms while locked', async () => {
    const { onPick, shape, check } = setup({}, true);
    expect(OPTIONS.map((o) => shape(o).tabIndex)).toEqual([0, -1, -1]);
    expect(check()).toBeDisabled();
    expect(onPick).not.toHaveBeenCalled();
  });
});

describe('SpokenOptions keyboard focus (fix round 1)', () => {
  it('after a wrong confirm the focus moves to the next open shape instead of dropping to the page', async () => {
    const audio = new FakeAudio();
    const view = render(<SpokenOptions options={OPTIONS} audio={audio} level="basic" marks={{}} disabled={false} onPick={() => {}} />);
    screen.getByRole('radio', { name: 'this' }).focus();
    await userEvent.keyboard('{Enter}'); // nothing selected yet: Enter selects the focused shape
    expect(screen.getByRole('radio', { name: 'this' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.keyboard('{Enter}'); // now it confirms
    view.rerender(<SpokenOptions options={OPTIONS} audio={audio} level="basic" marks={{ this: 'wrong' }} disabled={false} onPick={() => {}} />);
    expect(screen.getByRole('radio', { name: 'that' })).toHaveFocus();
  });
});

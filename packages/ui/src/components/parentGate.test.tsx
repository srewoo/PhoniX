import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRng } from '@phonix/core';
import { GATE_LOCK_KEY, GATE_LOCK_MS, answerOf, makeGateQuestion, resetGateLockout } from './parentGateLogic';
import { ParentGate } from './ParentGate';

describe('makeGateQuestion', () => {
  it('always asks a times-table or carrying sum with a two-digit answer', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed < 200; seed++) {
      const q = makeGateQuestion(createRng(seed));
      expect(q.answer).toBeGreaterThanOrEqual(10);
      expect(q.answer).toBeLessThanOrEqual(99);
      expect(answerOf(q.text)).toBe(q.answer);
      kinds.add(q.text.includes('times') ? 'times' : 'plus');
      if (q.text.includes('plus')) {
        const [a, b] = q.text.match(/\d+/g)!.map(Number) as [number, number];
        expect(a).toBeGreaterThanOrEqual(11);
        expect((a % 10) + (b % 10)).toBeGreaterThanOrEqual(10);
      }
    }
    expect(kinds).toEqual(new Set(['times', 'plus']));
  });
  it('avoids repeating the previous answer', () => {
    const rng = createRng(3);
    const first = makeGateQuestion(rng);
    for (let i = 0; i < 20; i++) expect(makeGateQuestion(rng, first.answer).answer).not.toBe(first.answer);
  });
});

describe('ParentGate', () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); cleanup(); resetGateLockout(); });
  const press = (el: HTMLElement) => act(() => { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
  const release = (el: HTMLElement) => act(() => { el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); });
  const holdThrough = () => {
    press(screen.getByRole('button', { name: /hold for grown-ups/i }));
    act(() => { vi.advanceTimersByTime(2100); });
  };
  const questionText = () => screen.getByText(/^what is/i).textContent ?? '';
  const keypad = () => screen.queryByRole('group', { name: /number keypad/i });
  const typeAnswer = async (n: number) => {
    for (const d of String(n)) await userEvent.click(screen.getByRole('button', { name: d }));
  };
  const wrongAnswer = () => (answerOf(questionText()) === 98 ? 97 : 98);

  it('requires a 2 second hold, then the right answer typed on the keypad', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onPass = vi.fn();
    render(<ParentGate onPass={onPass} onCancel={() => {}} seed={4} />);
    const hold = screen.getByRole('button', { name: /hold for grown-ups/i });
    expect(keypad()).toBeNull();
    press(hold);
    act(() => { vi.advanceTimersByTime(1000); });
    release(hold);
    act(() => { vi.advanceTimersByTime(2000); });
    expect(keypad()).toBeNull();
    holdThrough();
    expect(keypad()).not.toBeNull();
    for (const d of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']) expect(screen.getByRole('button', { name: d })).toHaveClass('gate__key');
    expect(screen.getByRole('button', { name: /delete last digit/i })).toHaveClass('gate__key');
    await typeAnswer(answerOf(questionText()));
    expect(onPass).toHaveBeenCalledOnce();
  });
  it('the delete key removes the last digit before the answer is checked', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onPass = vi.fn();
    render(<ParentGate onPass={onPass} onCancel={() => {}} seed={4} />);
    holdThrough();
    const answer = String(answerOf(questionText()));
    const wrongFirst = answer[0] === '9' ? '8' : '9';
    await userEvent.click(screen.getByRole('button', { name: wrongFirst }));
    expect(screen.getByRole('status', { name: /your answer/i })).toHaveTextContent(wrongFirst);
    await userEvent.click(screen.getByRole('button', { name: /delete last digit/i }));
    await typeAnswer(Number(answer));
    expect(onPass).toHaveBeenCalledOnce();
  });
  it('accepts digits from a physical keyboard', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onPass = vi.fn();
    render(<ParentGate onPass={onPass} onCancel={() => {}} seed={4} />);
    holdThrough();
    for (const d of String(answerOf(questionText()))) fireEvent.keyDown(window, { key: d });
    expect(onPass).toHaveBeenCalledOnce();
  });
  it('can be held with the Space key', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<ParentGate onPass={() => {}} onCancel={() => {}} seed={4} />);
    const hold = screen.getByRole('button', { name: /hold for grown-ups/i });
    expect(hold).toHaveFocus();
    fireEvent.keyDown(hold, { key: ' ' });
    act(() => { vi.advanceTimersByTime(2100); });
    expect(keypad()).not.toBeNull();
  });
  it('a wrong answer shows a new question and restarts the hold', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onPass = vi.fn();
    render(<ParentGate onPass={onPass} onCancel={() => {}} />);
    holdThrough();
    const before = questionText();
    await typeAnswer(wrongAnswer());
    expect(screen.getByText(/not quite/i)).toBeInTheDocument();
    expect(keypad()).toBeNull();
    expect(screen.getByRole('button', { name: /hold for grown-ups/i })).toHaveFocus();
    holdThrough();
    expect(questionText()).not.toBe(before);
    expect(onPass).not.toHaveBeenCalled();
  });
  it('three wrong answers lock the gate for a minute', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onPass = vi.fn();
    render(<ParentGate onPass={onPass} onCancel={() => {}} />);
    for (let i = 0; i < 3; i++) { holdThrough(); await typeAnswer(wrongAnswer()); }
    expect(screen.queryByRole('button', { name: /hold for grown-ups/i })).toBeNull();
    expect(screen.getByText(/take a short break/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(GATE_LOCK_MS - 1000); });
    expect(screen.queryByRole('button', { name: /hold for grown-ups/i })).toBeNull();
    act(() => { vi.advanceTimersByTime(1500); });
    expect(screen.getByRole('button', { name: /hold for grown-ups/i })).toBeInTheDocument();
    expect(onPass).not.toHaveBeenCalled();
  });
  it('saves the lock end time in localStorage so a reload keeps the lock', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { unmount } = render(<ParentGate onPass={() => {}} onCancel={() => {}} />);
    for (let i = 0; i < 3; i++) { holdThrough(); await typeAnswer(wrongAnswer()); }
    const saved = Number(localStorage.getItem(GATE_LOCK_KEY));
    expect(saved).toBeGreaterThan(Date.now());
    unmount();
    render(<ParentGate onPass={() => {}} onCancel={() => {}} />);
    expect(screen.queryByRole('button', { name: /hold for grown-ups/i })).toBeNull();
    expect(screen.getByText(/take a short break/i)).toBeInTheDocument();
  });
  it('still locks when localStorage throws', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    render(<ParentGate onPass={() => {}} onCancel={() => {}} />);
    for (let i = 0; i < 3; i++) { holdThrough(); await typeAnswer(wrongAnswer()); }
    expect(screen.getByText(/take a short break/i)).toBeInTheDocument();
  });
  it('closes with Escape', async () => {
    const onCancel = vi.fn();
    render(<ParentGate onPass={() => {}} onCancel={onCancel} seed={1} />);
    await userEvent.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledOnce();
  });
  it('closes with the Back button', async () => {
    const onCancel = vi.fn();
    render(<ParentGate onPass={() => {}} onCancel={onCancel} seed={1} />);
    await userEvent.click(screen.getByRole('button', { name: /back/i }));
    expect(onCancel).toHaveBeenCalledOnce();
  });
  it('traps Tab and restores focus on unmount', async () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const { unmount } = render(<ParentGate onPass={() => {}} onCancel={() => {}} seed={1} />);
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
    unmount();
    expect(opener).toHaveFocus();
    opener.remove();
  });
});

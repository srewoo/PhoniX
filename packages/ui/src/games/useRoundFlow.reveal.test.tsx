import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { FakeAudio } from '../audio/fakes';
import { REVEAL_HOLD_MS, useRoundFlow, WRONG_REPLAY_DELAY_MS } from './useRoundFlow';

const setup = (opts = {}) => {
  const onAnswer = vi.fn();
  const onDone = vi.fn();
  const audio = new FakeAudio();
  const props = { rounds: [{ itemId: 'a' }, { itemId: 'b' }], audio, level: 'basic' as const, onAnswer, onDone };
  const hook = renderHook(() => useRoundFlow(props, opts));
  return { ...hook, onAnswer, onDone, audio };
};

const flush = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

describe('useRoundFlow corrective feedback', () => {
  it('on the second miss shows and says the answer, then moves on by itself', async () => {
    vi.useFakeTimers();
    const onReveal = vi.fn(async () => {});
    const { result, onAnswer } = setup({ onReveal });
    act(() => result.current.submit(false, 'x'));
    expect(result.current.feedback).toBe('again');
    act(() => result.current.submit(false, 'y'));
    expect(result.current.feedback).toBe('reveal');
    await flush(WRONG_REPLAY_DELAY_MS);
    expect(onReveal).toHaveBeenCalledWith({ itemId: 'a' });
    await flush(REVEAL_HOLD_MS);
    expect(result.current.round?.itemId).toBe('b');
    expect(result.current.feedback).toBe('idle');
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onAnswer).toHaveBeenCalledWith('a', false);
    vi.useRealTimers();
  });
  it('ignores taps while the answer is being shown', async () => {
    vi.useFakeTimers();
    const { result, onAnswer } = setup();
    act(() => { result.current.submit(false); result.current.submit(false); result.current.submit(true); });
    expect(result.current.feedback).toBe('reveal');
    await flush(WRONG_REPLAY_DELAY_MS + REVEAL_HOLD_MS);
    expect(onAnswer).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
  it('remembers wrong picks for this round only so they can be marked', async () => {
    vi.useFakeTimers();
    const { result } = setup();
    act(() => result.current.submit(false, 'x'));
    expect([...result.current.wrongPicks]).toEqual(['x']);
    act(() => result.current.submit(true, 'a'));
    await flush(1000);
    expect(result.current.wrongPicks.size).toBe(0);
    vi.useRealTimers();
  });
  it('tapping every option in turn never scores: only the first try is reported', async () => {
    vi.useFakeTimers();
    const { result, onAnswer, onDone } = setup();
    for (let r = 0; r < 2; r++) {
      act(() => result.current.submit(false));
      act(() => result.current.submit(true));
      await flush(1000);
    }
    expect(onAnswer.mock.calls).toEqual([['a', false], ['b', false]]);
    expect(onDone).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
  it('runs onRight after a right answer (e.g. to say the word only after the child answered)', () => {
    vi.useFakeTimers();
    const onRight = vi.fn();
    const { result } = setup({ onRight });
    act(() => result.current.submit(true));
    expect(onRight).toHaveBeenCalledWith({ itemId: 'a' });
    vi.useRealTimers();
  });
});

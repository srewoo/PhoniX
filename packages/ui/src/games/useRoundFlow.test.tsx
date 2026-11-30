import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { FakeAudio } from '../audio/fakes';
import { NEXT_DELAY_MS, useRoundFlow, WRONG_REPLAY_DELAY_MS } from './useRoundFlow';

describe('useRoundFlow', () => {
  it('reports only the first attempt and advances after a right answer', () => {
    vi.useFakeTimers();
    const onAnswer = vi.fn();
    const onDone = vi.fn();
    const props = { rounds: [{ itemId: 'a' }, { itemId: 'b' }], audio: new FakeAudio(), level: 'basic' as const, onAnswer, onDone };
    const { result } = renderHook(() => useRoundFlow(props));
    act(() => result.current.submit(false));
    act(() => result.current.submit(true));
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onAnswer).toHaveBeenCalledWith('a', false);
    act(() => { vi.advanceTimersByTime(NEXT_DELAY_MS); });
    expect(result.current.round?.itemId).toBe('b');
    act(() => result.current.submit(true));
    act(() => { vi.advanceTimersByTime(NEXT_DELAY_MS); });
    expect(onDone).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
  it('ignores a second right answer submitted in the same tick', () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    const props = { rounds: [{ itemId: 'a' }], audio: new FakeAudio(), level: 'basic' as const, onAnswer: vi.fn(), onDone };
    const { result } = renderHook(() => useRoundFlow(props));
    act(() => { result.current.submit(true); result.current.submit(true); });
    act(() => { vi.advanceTimersByTime(NEXT_DELAY_MS * 2); });
    expect(onDone).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
  it('calls onWrong after the gentle sound, and a quick right answer cancels the replay', () => {
    vi.useFakeTimers();
    const onWrong = vi.fn();
    const props = { rounds: [{ itemId: 'a' }], audio: new FakeAudio(), level: 'basic' as const, onAnswer: vi.fn(), onDone: vi.fn() };
    const { result } = renderHook(() => useRoundFlow(props, { onWrong }));
    act(() => result.current.submit(false));
    act(() => { vi.advanceTimersByTime(WRONG_REPLAY_DELAY_MS); });
    expect(onWrong).toHaveBeenCalledWith({ itemId: 'a' });
    act(() => result.current.submit(false));
    act(() => result.current.submit(true));
    act(() => { vi.advanceTimersByTime(WRONG_REPLAY_DELAY_MS); });
    expect(onWrong).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
});

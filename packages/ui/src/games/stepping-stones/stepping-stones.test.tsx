import { describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRng, graphemeAudioKey } from '@phonix/core';
import { findUnit, GRAPHEMES } from '@phonix/content';
import { FakeAudio } from '../../audio/fakes';
import { buildStonesRounds, isStonesCorrect, steppingStones } from './index';

const unit = findUnit('w1-u02')!.unit;
const ctx = { unitId: unit.id, catalog: GRAPHEMES, rng: createRng(3), taughtGraphemes: ['s', 'a', 't', 'p', 'i', 'n'], knownWords: [], level: 'basic' as const };

describe('Stepping Stones', () => {
  it('is correct only when hops equal the number of sounds', () => {
    const word = { text: 'ship', graphemes: ['sh', 'i', 'p'] };
    expect(isStonesCorrect({ itemId: 'w:ship', word, stones: 5 }, 3)).toBe(true);
    expect(isStonesCorrect({ itemId: 'w:ship', word, stones: 5 }, 4)).toBe(false);
  });
  it('lets the child hop and submit', async () => {
    const onAnswer = vi.fn();
    const [round] = buildStonesRounds(unit, ctx);
    render(<steppingStones.Component rounds={[round!]} audio={new FakeAudio()} level="basic" onAnswer={onAnswer} onDone={() => {}} />);
    for (let i = 0; i < round!.word.graphemes.length; i++) await userEvent.click(screen.getByRole('button', { name: /hop/i }));
    await userEvent.click(screen.getByRole('button', { name: /that is all the sounds/i }));
    expect(onAnswer).toHaveBeenCalledWith(round!.itemId, true);
  });
  it('a stone that lands on a split digraph draws it as vowel, gap, e (polish C1)', async () => {
    const round = { itemId: 'w:like', word: { text: 'like', graphemes: ['l', 'i_e', 'k'] }, stones: 5 };
    const { container } = render(<steppingStones.Component rounds={[round]} audio={new FakeAudio()} level="intermediate" onAnswer={() => {}} onDone={() => {}} />);
    for (let i = 0; i < 3; i++) await userEvent.click(screen.getByRole('button', { name: /hop/i }));
    await userEvent.click(screen.getByRole('button', { name: /that is all the sounds/i }));
    await waitFor(() => expect(container.querySelectorAll('.stone .split')).toHaveLength(1));
    expect(screen.getByText('i, consonant, e')).toBeInTheDocument();
  });
  it('double-clicking Done plays each grapheme sound once', async () => {
    class SlowAudio extends FakeAudio {
      override async play(key: string) { this.played.push(key); await new Promise((r) => setTimeout(r, 5)); return 'played' as const; }
    }
    const audio = new SlowAudio();
    const [round] = buildStonesRounds(unit, ctx);
    render(<steppingStones.Component rounds={[round!]} audio={audio} level="basic" onAnswer={() => {}} onDone={() => {}} />);
    for (let i = 0; i < round!.word.graphemes.length; i++) await userEvent.click(screen.getByRole('button', { name: /hop/i }));
    await userEvent.dblClick(screen.getByRole('button', { name: /that is all the sounds/i }));
    const expected = round!.word.graphemes.map((id) => graphemeAudioKey(GRAPHEMES.get(id)!));
    await waitFor(() => expect(audio.played.filter((k) => expected.includes(k))).toEqual(expected));
  });
});

describe('Stepping Stones feedback', () => {
  it('on the second wrong count lights the right stones with their letters and sounds the word out', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const audio = new FakeAudio();
    const round = { itemId: 'w:pin', word: { text: 'pin', graphemes: ['p', 'i', 'n'] }, stones: 5 };
    const { container } = render(<steppingStones.Component rounds={[round]} audio={audio} level="basic" onAnswer={() => {}} onDone={() => {}} />);
    for (let miss = 0; miss < 2; miss++) {
      await user.click(screen.getByRole('button', { name: /hop/i }));
      await user.click(screen.getByRole('button', { name: /that is all the sounds/i }));
      await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    }
    expect([...container.querySelectorAll('.stone')].map((s) => s.textContent)).toEqual(['p', 'i', 'n', '', '']);
    expect(audio.played.slice(-5)).toEqual(['instruction.reveal', 'phoneme.p', 'phoneme.ih', 'phoneme.n', 'word.pin']);
    vi.useRealTimers();
  });
  it('gives Basic controls an icon', () => {
    const round = { itemId: 'w:pin', word: { text: 'pin', graphemes: ['p', 'i', 'n'] }, stones: 5 };
    render(<steppingStones.Component rounds={[round]} audio={new FakeAudio()} level="basic" onAnswer={() => {}} onDone={() => {}} />);
    expect(screen.getByRole('button', { name: 'Hop' })).toHaveTextContent('👣');
  });
});

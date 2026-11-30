import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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

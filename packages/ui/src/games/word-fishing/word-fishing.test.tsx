import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRng } from '@phonix/core';
import { findUnit, GRAPHEMES } from '@phonix/content';
import { FakeAudio } from '../../audio/fakes';
import { buildFishRounds, isFishCorrect, wordFishing } from './index';

const unit = findUnit('w2-u03')!.unit;
const ctx = { unitId: unit.id, catalog: GRAPHEMES, rng: createRng(8), taughtGraphemes: [], knownWords: [], level: 'basic' as const };

describe('Word Fishing', () => {
  it('mixes real and nonsense words with distinct item ids', () => {
    const rounds = buildFishRounds(unit, ctx);
    expect(rounds.filter((r) => r.real)).toHaveLength(4);
    expect(rounds.filter((r) => !r.real).every((r) => r.itemId.startsWith('n:'))).toBe(true);
  });
  it('keeps real words and releases silly ones', async () => {
    const onAnswer = vi.fn();
    const round = buildFishRounds(unit, ctx).find((r) => !r.real)!;
    expect(isFishCorrect(round, false)).toBe(true);
    render(<wordFishing.Component rounds={[round]} audio={new FakeAudio()} level="basic" onAnswer={onAnswer} onDone={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /let it swim/i }));
    expect(onAnswer).toHaveBeenCalledWith(round.itemId, true);
  });
  it('sounds out with phonemes only, never the whole word', async () => {
    const audio = new FakeAudio();
    const round = buildFishRounds(unit, ctx)[0]!;
    render(<wordFishing.Component rounds={[round]} audio={audio} level="intermediate" onAnswer={() => {}} onDone={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /tap to sound it out/i }));
    await waitFor(() => expect(audio.played.some((k) => k.startsWith('phoneme.'))).toBe(true));
    expect(audio.played.some((k) => k.startsWith('word.'))).toBe(false);
  });
  it('plays the instruction once across two rounds', async () => {
    const audio = new FakeAudio();
    const rounds = buildFishRounds(unit, ctx).slice(0, 2);
    render(<wordFishing.Component rounds={rounds} audio={audio} level="basic" onAnswer={() => {}} onDone={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: rounds[0]!.real ? /keep it/i : /let it swim/i }));
    await waitFor(() => expect(screen.getByRole('list', { name: /round 2 of 2/i })).toBeInTheDocument());
    expect(audio.played.filter((k) => k === 'instruction.word-fishing')).toHaveLength(1);
  });
});

describe('Word Fishing for non-readers', () => {
  const real = { itemId: 'w:hot', word: { text: 'hot', graphemes: ['h', 'o', 't'] }, real: true };
  it('on Basic plays the fish word sounds by itself after the instruction', async () => {
    const audio = new FakeAudio();
    render(<wordFishing.Component rounds={[real]} audio={audio} level="basic" onAnswer={() => {}} onDone={() => {}} />);
    await waitFor(() => expect(audio.played).toEqual(['instruction.word-fishing', 'phoneme.h', 'phoneme.o', 'phoneme.t']));
  });
  it('shows a fish and icon buttons on Basic', () => {
    render(<wordFishing.Component rounds={[real]} audio={new FakeAudio()} level="basic" onAnswer={() => {}} onDone={() => {}} />);
    expect(screen.getByRole('button', { name: /tap to sound it out/i })).toHaveTextContent('🐟');
    expect(screen.getByRole('button', { name: /keep it/i })).toHaveTextContent('🎣');
    expect(screen.getByRole('button', { name: /let it swim/i })).toHaveTextContent('🌊');
  });
  it('says a real word after the child keeps it', async () => {
    const audio = new FakeAudio();
    render(<wordFishing.Component rounds={[real]} audio={audio} level="intermediate" onAnswer={() => {}} onDone={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /keep it/i }));
    expect(audio.played.at(-1)).toBe('word.hot');
  });
});

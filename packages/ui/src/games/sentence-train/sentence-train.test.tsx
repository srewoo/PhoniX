import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FakeAudio } from '../../audio/fakes';
import { sentenceTrain } from './index';

const round = { itemId: 's:w5-u14.0', sentenceKey: 'sentence.w5-u14.0', tokens: ['the', 'goat', 'is', 'in', 'the', 'boat'], gap: 1, options: ['coat', 'goat', 'got'] };

describe('Sentence Train', () => {
  it('pauses silently at the gap, never says the gap word, then plays the sentence when solved', async () => {
    const audio = new FakeAudio();
    const onAnswer = vi.fn();
    render(<sentenceTrain.Component rounds={[round]} audio={audio} level="intermediate" onAnswer={onAnswer} onDone={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /read it to me/i }));
    await waitFor(() => expect(screen.getByText('?').className).toContain('car--lit'));
    expect(audio.played).not.toContain('word.goat');
    await waitFor(() => expect(audio.played).toContain('word.boat'), { timeout: 2000 });
    expect(audio.played).not.toContain('word.goat');
    await userEvent.click(screen.getByRole('button', { name: 'goat' }));
    expect(onAnswer).toHaveBeenCalledWith('s:w5-u14.0', true);
    expect(audio.played).toContain('sentence.w5-u14.0');
  });
  it('ignores a second tap while reading and stops cleanly on unmount', async () => {
    const audio = new FakeAudio();
    const { unmount } = render(<sentenceTrain.Component rounds={[round]} audio={audio} level="intermediate" onAnswer={() => {}} onDone={() => {}} />);
    const btn = screen.getByRole('button', { name: /read it to me/i });
    await userEvent.click(btn);
    await userEvent.click(btn);
    unmount();
    await new Promise((r) => setTimeout(r, 600));
    expect(audio.played.filter((k) => k === 'word.the')).toHaveLength(1);
    expect(audio.played).not.toContain('word.boat');
  });
});

describe('Sentence Train display and distractors', () => {
  it('keeps capitals and punctuation on screen', () => {
    const shown = { ...round, shown: ['The', 'goat', 'is', 'in', 'the', 'boat.'] };
    render(<sentenceTrain.Component rounds={[shown]} audio={new FakeAudio()} level="intermediate" onAnswer={() => {}} onDone={() => {}} />);
    expect(screen.getByText('The')).toBeInTheDocument();
    expect(screen.getByText('boat.')).toBeInTheDocument();
  });
  it('uses the authored distractors from content', async () => {
    const { buildTrainRounds } = await import('./logic');
    const { findUnit, GRAPHEMES } = await import('@phonix/content');
    const { createRng } = await import('@phonix/core');
    const unit = findUnit('w7-u10')!.unit;
    const rounds = buildTrainRounds(unit, { unitId: unit.id, catalog: GRAPHEMES, rng: createRng(1), taughtGraphemes: [], knownWords: [], level: 'advanced' });
    const rabbit = rounds.find((r) => r.tokens[r.gap] === 'rabbit')!;
    expect(rabbit.options).not.toContain('robot');
    expect([...rabbit.options].sort()).toEqual(['jumped', 'rabbit', 'slowly']);
    expect(rabbit.shown?.[0]).toBe('The');
  });
});

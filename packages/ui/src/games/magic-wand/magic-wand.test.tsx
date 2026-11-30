import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FakeAudio } from '../../audio/fakes';
import { isWandCorrect, magicWand } from './index';

const round = { itemId: 'w:cape', from: 'cap', to: 'cape', wand: 'e', target: 'to' as const };

describe('Magic Wand', () => {
  it('is correct when the wand state matches the target word', () => {
    expect(isWandCorrect(round, true)).toBe(true);
    expect(isWandCorrect({ ...round, target: 'from' }, true)).toBe(false);
  });
  it('transforms the word and plays it when the wand is used', async () => {
    const audio = new FakeAudio();
    const onAnswer = vi.fn();
    render(<magicWand.Component rounds={[round]} audio={audio} level="intermediate" onAnswer={onAnswer} onDone={() => {}} />);
    expect(screen.getByText('cap')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Wave the wand: add e' }));
    expect(screen.getByText('cape')).toBeInTheDocument();
    expect(audio.played).toContain('word.cape');
    await userEvent.click(screen.getByRole('button', { name: /this is the word/i }));
    expect(onAnswer).toHaveBeenCalledWith('w:cape', true);
  });
});

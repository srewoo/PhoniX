import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FakeAudio } from '../../audio/fakes';
import { cutsFor, isChopCorrect, syllableChop } from './index';

describe('Syllable Chop', () => {
  it('computes cut positions between syllables', () => {
    expect(cutsFor(['sun', 'set'])).toEqual([3]);
    expect(cutsFor(['fan', 'tas', 'tic'])).toEqual([3, 6]);
  });
  it('compares cuts regardless of tap order', () => {
    expect(isChopCorrect({ itemId: 'w:fantastic', text: 'fantastic', cuts: [3, 6] }, [6, 3])).toBe(true);
  });
  it('lets the child chop and submit', async () => {
    const onAnswer = vi.fn();
    render(<syllableChop.Component rounds={[{ itemId: 'w:sunset', text: 'sunset', cuts: [3] }]} audio={new FakeAudio()}
      level="advanced" onAnswer={onAnswer} onDone={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Chop between n and s' }));
    await userEvent.click(screen.getByRole('button', { name: /chop it/i }));
    expect(onAnswer).toHaveBeenCalledWith('w:sunset', true);
  });
});

describe('Syllable Chop instruction', () => {
  it('plays the instruction once across two rounds', async () => {
    const audio = new FakeAudio();
    render(<syllableChop.Component rounds={[{ itemId: 'w:sunset', text: 'sunset', cuts: [3] }, { itemId: 'w:cupcake', text: 'cupcake', cuts: [3] }]}
      audio={audio} level="intermediate" onAnswer={() => {}} onDone={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Chop between n and s' }));
    await userEvent.click(screen.getByRole('button', { name: /chop it/i }));
    await screen.findByRole('button', { name: 'Chop between p and c' }, { timeout: 2000 });
    expect(audio.played.filter((k) => k === 'instruction.syllable-chop')).toHaveLength(1);
    expect(audio.played).toContain('word.cupcake');
  });
});

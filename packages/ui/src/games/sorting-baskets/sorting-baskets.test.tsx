import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRng } from '@phonix/core';
import { findUnit, GRAPHEMES } from '@phonix/content';
import { FakeAudio } from '../../audio/fakes';
import { buildSortRounds, sortingBaskets } from './index';

const unit = findUnit('w5-u01')!.unit;
const ctx = { unitId: unit.id, catalog: GRAPHEMES, rng: createRng(6), taughtGraphemes: [], knownWords: [], level: 'intermediate' as const };

describe('Sorting Baskets', () => {
  it('answers with the focus grapheme contained in the word', () => {
    for (const r of buildSortRounds(unit, ctx)) {
      const word = unit.words.find((w) => w.text === r.text)!;
      expect(word.graphemes).toContain(r.answer);
    }
  });
  it('drops a word into the right basket', async () => {
    const onAnswer = vi.fn();
    const [round] = buildSortRounds(unit, ctx);
    render(<sortingBaskets.Component rounds={[round!]} audio={new FakeAudio()} level="intermediate" onAnswer={onAnswer} onDone={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: `Basket ${GRAPHEMES.get(round!.answer)!.display}` }));
    expect(onAnswer).toHaveBeenCalledWith(round!.itemId, true);
  });
});

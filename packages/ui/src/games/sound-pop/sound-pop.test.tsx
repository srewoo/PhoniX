import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRng } from '@phonix/core';
import { findUnit, GRAPHEMES } from '@phonix/content';
import { FakeAudio } from '../../audio/fakes';
import { buildSoundPopRounds, soundPop } from './index';

const unit = findUnit('w1-u01')!.unit;
const ctx = { unitId: unit.id, catalog: GRAPHEMES, rng: createRng(1), taughtGraphemes: ['s', 'a', 't', 'p'], knownWords: [], level: 'basic' as const };

describe('Sound Pop', () => {
  it('builds rounds for each focus grapheme with 3 options on basic', () => {
    const rounds = buildSoundPopRounds(unit, ctx);
    expect(rounds.length).toBeGreaterThanOrEqual(4);
    expect(rounds.every((r) => r.options.length === 3 && r.options.includes(r.answer))).toBe(true);
  });
  it('plays the target sound and accepts the right bubble', async () => {
    const audio = new FakeAudio();
    const onAnswer = vi.fn();
    const rounds = buildSoundPopRounds(unit, ctx);
    render(<soundPop.Component rounds={rounds} audio={audio} level="basic" onAnswer={onAnswer} onDone={() => {}} />);
    await waitFor(() => expect(audio.played).toEqual(['instruction.sound-pop', rounds[0]!.prompt]));
    const answerLabel = GRAPHEMES.get(rounds[0]!.answer)!.display;
    await userEvent.click(screen.getByRole('button', { name: answerLabel }));
    expect(onAnswer).toHaveBeenCalledWith(rounds[0]!.itemId, true);
  });
});

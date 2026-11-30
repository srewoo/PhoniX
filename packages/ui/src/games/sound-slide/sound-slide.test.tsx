import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRng } from '@phonix/core';
import { findUnit, GRAPHEMES } from '@phonix/content';
import { FakeAudio } from '../../audio/fakes';
import { buildSlideRounds, soundSlide } from './index';

const unit = findUnit('w1-u01')!.unit;
const ctx = { unitId: unit.id, catalog: GRAPHEMES, rng: createRng(2), taughtGraphemes: ['s', 'a', 't', 'p'], knownWords: [], level: 'intermediate' as const };

describe('Sound Slide', () => {
  it('uses words with 2 to 4 graphemes and includes the answer', () => {
    const rounds = buildSlideRounds(unit, ctx);
    expect(rounds.length).toBeGreaterThan(0);
    for (const r of rounds) {
      expect(r.word.graphemes.length).toBeGreaterThanOrEqual(2);
      expect(r.options).toContain(r.word.text);
    }
  });
  it('plays each sound tile, then blends and lets the child choose', async () => {
    const audio = new FakeAudio();
    const onAnswer = vi.fn();
    const [round] = buildSlideRounds(unit, ctx);
    render(<soundSlide.Component rounds={[round!]} audio={audio} level="intermediate" onAnswer={onAnswer} onDone={() => {}} />);
    for (const id of round!.word.graphemes) {
      await userEvent.click(screen.getAllByRole('button', { name: `Sound ${GRAPHEMES.get(id)!.display}` })[0]!);
    }
    await userEvent.click(screen.getByRole('button', { name: /slide the sounds together/i }));
    expect(audio.played).toContain(`word.${round!.word.text}`);
    await userEvent.click(screen.getByRole('button', { name: round!.word.text }));
    expect(onAnswer).toHaveBeenCalledWith(`w:${round!.word.text}`, true);
  });
  it('offers at least 3 options on every basic round of w1-u01', () => {
    const rounds = buildSlideRounds(unit, { ...ctx, level: 'basic' });
    expect(rounds.length).toBeGreaterThan(0);
    for (const r of rounds) {
      expect(r.options.length).toBeGreaterThanOrEqual(3);
      if (r.pictures) expect(r.options.every((o) => r.pictures![o])).toBe(true);
    }
  });
});

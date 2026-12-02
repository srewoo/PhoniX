import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRng, rimeOf } from '@phonix/core';
import { findUnit, GRAPHEMES } from '@phonix/content';
import { FakeAudio } from '../../audio/fakes';
import { buildRhymeRounds, rhymePond } from './index';

describe('Rhyme Pond', () => {
  it('pairs each prompt with a rhyming answer and non-rhyming distractors', () => {
    const unit = findUnit('w1-u05')!.unit;
    const byText = new Map(unit.words.map((w) => [w.text, w]));
    const rounds = buildRhymeRounds(unit, { unitId: unit.id, catalog: GRAPHEMES, rng: createRng(4), taughtGraphemes: [], knownWords: [], level: 'basic' });
    expect(rounds.length).toBeGreaterThan(0);
    for (const r of rounds) {
      const rime = rimeOf(byText.get(r.prompt)!, GRAPHEMES);
      expect(rimeOf(byText.get(r.answer)!, GRAPHEMES)).toBe(rime);
      r.options.filter((o) => o !== r.answer).forEach((o) => expect(rimeOf(byText.get(o)!, GRAPHEMES)).not.toBe(rime));
    }
  });
});

describe('Rhyme Pond on Basic needs no reading (fix round 1)', () => {
  const round = { itemId: 'w:cat', prompt: 'mat', answer: 'cat', options: ['cat', 'dog', 'pin'] };
  const view = (level: 'basic' | 'intermediate') => {
    const audio = new FakeAudio();
    const onAnswer = vi.fn();
    const r = render(<rhymePond.Component rounds={[round]} audio={audio} level={level} onAnswer={onAnswer} onDone={() => {}} />);
    return { audio, onAnswer, ...r };
  };
  it('says the prompt, shows an ear to hear it again and no written words', async () => {
    const { audio, container } = view('basic');
    await waitFor(() => expect(audio.played).toContain('word.mat'));
    const again = screen.getByRole('button', { name: /hear the word again/i });
    expect(again).toHaveTextContent('👂');
    await userEvent.click(again);
    expect(audio.played.at(-1)).toBe('word.mat');
    const seen = container.cloneNode(true) as HTMLElement;
    seen.querySelectorAll('[aria-label], .visually-hidden').forEach((n) => { n.textContent = ''; });
    for (const word of ['mat', 'cat', 'dog', 'pin']) expect(seen.textContent).not.toContain(word);
  });
  it('choices are spoken shapes: a tap says and selects, Check answers', async () => {
    const { audio, onAnswer } = view('basic');
    await userEvent.click(screen.getByRole('radio', { name: 'dog' }));
    expect(audio.played.at(-1)).toBe('word.dog');
    expect(onAnswer).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('radio', { name: 'cat' }));
    await userEvent.click(screen.getByRole('button', { name: /check/i }));
    expect(onAnswer.mock.calls).toEqual([['w:cat', true]]);
  });
  it('Intermediate keeps the written prompt card and word tiles', () => {
    view('intermediate');
    expect(screen.getByRole('button', { name: 'mat' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'cat' })).toBeInTheDocument();
    expect(screen.queryByRole('radio')).toBeNull();
  });
});

import { describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRng } from '@phonix/core';
import { findUnit, GRAPHEMES, taughtGraphemesThrough } from '@phonix/content';
import { FakeAudio } from '../../audio/fakes';
import { buildAWord, buildBuildRounds, isBuildCorrect } from './index';

const unit = findUnit('w1-u03')!.unit;
const ctx = { unitId: unit.id, catalog: GRAPHEMES, rng: createRng(5), taughtGraphemes: taughtGraphemesThrough(unit.id), knownWords: [], level: 'basic' as const };

describe('Build-a-Word', () => {
  it('offers the word graphemes plus two distractors, pictures on basic', () => {
    for (const r of buildBuildRounds(unit, ctx)) {
      expect(r.tiles.length).toBe(r.word.graphemes.length + 2);
      expect(r.word.picture).toBeTruthy();
    }
  });
  it('accepts graphemes that spell the word', () => {
    const round = { itemId: 'w:mad', word: { text: 'mad', graphemes: ['m', 'a', 'd'] }, tiles: [] };
    expect(isBuildCorrect(round, ['m', 'a', 'd'], GRAPHEMES)).toBe(true);
    expect(isBuildCorrect(round, ['d', 'a', 'm'], GRAPHEMES)).toBe(false);
  });
  it('plays each sound as its tile lands and submits when the boxes are full', async () => {
    const audio = new FakeAudio();
    const onAnswer = vi.fn();
    const [round] = buildBuildRounds(unit, ctx);
    render(<buildAWord.Component rounds={[round!]} audio={audio} level="basic" onAnswer={onAnswer} onDone={() => {}} />);
    for (const id of round!.word.graphemes) {
      await userEvent.click(screen.getAllByRole('button', { name: `Add ${GRAPHEMES.get(id)!.display}` }).find((b) => !b.hasAttribute('disabled'))!);
    }
    expect(audio.played).toContain(`phoneme.${GRAPHEMES.get(round!.word.graphemes[0]!)!.phoneme}`);
    expect(onAnswer).toHaveBeenCalledWith(round!.itemId, true);
  });
  it('lets the child retry after a wrong build and reports only once', async () => {
    const onAnswer = vi.fn();
    const round = { itemId: 'w:mad', word: { text: 'mad', graphemes: ['m', 'a', 'd'] }, tiles: ['d', 'a', 'm', 's', 't'] };
    render(<buildAWord.Component rounds={[round]} audio={new FakeAudio()} level="basic" onAnswer={onAnswer} onDone={() => {}} />);
    const tap = (d: string) => userEvent.click(screen.getByRole('button', { name: `Add ${d}` }));
    for (const d of ['d', 'a', 'm']) await tap(d);
    expect(onAnswer).toHaveBeenCalledWith('w:mad', false);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add d' })).toBeEnabled());
    for (const d of ['m', 'a', 'd']) await tap(d);
    expect(onAnswer).toHaveBeenCalledTimes(1);
  });
  it('still clears a wrong build when a tile is tapped during the clear delay', async () => {
    const onAnswer = vi.fn();
    const round = { itemId: 'w:mad', word: { text: 'mad', graphemes: ['m', 'a', 'd'] }, tiles: ['d', 'a', 'm', 's', 't'] };
    render(<buildAWord.Component rounds={[round]} audio={new FakeAudio()} level="basic" onAnswer={onAnswer} onDone={() => {}} />);
    const tap = (d: string) => userEvent.click(screen.getByRole('button', { name: `Add ${d}` }));
    for (const d of ['d', 'a', 'm']) await tap(d);
    await userEvent.click(screen.getByRole('button', { name: 'Add s' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add d' })).toBeEnabled());
    for (const d of ['m', 'a', 'd']) await tap(d);
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onAnswer).toHaveBeenLastCalledWith('w:mad', false);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/\S/));
  });
});

describe('Build-a-Word feedback and split digraphs', () => {
  it('marks the first wrong box after a wrong build', async () => {
    const round = { itemId: 'w:mad', word: { text: 'mad', graphemes: ['m', 'a', 'd'] }, tiles: ['d', 'a', 'm', 's', 't'] };
    const { container } = render(<buildAWord.Component rounds={[round]} audio={new FakeAudio()} level="basic" onAnswer={() => {}} onDone={() => {}} />);
    for (const d of ['m', 'a', 't']) await userEvent.click(screen.getByRole('button', { name: `Add ${d}` }));
    const slots = [...container.querySelectorAll('.slot')];
    expect(slots.map((s) => s.classList.contains('slot--wrong'))).toEqual([false, false, true]);
  });
  it('shows "like" in real positions, l i k e, with the i and e linked', async () => {
    const round = { itemId: 'w:like', word: { text: 'like', graphemes: ['l', 'i_e', 'k'] }, tiles: ['k', 'i_e', 'l'] };
    const { container } = render(<buildAWord.Component rounds={[round]} audio={new FakeAudio()} level="intermediate" onAnswer={() => {}} onDone={() => {}} />);
    expect(screen.getByRole('button', { name: 'Add i, consonant, e' }).querySelector('.split__gap')).not.toBeNull(); // polish C1
    for (const d of ['l', 'i, consonant, e', 'k']) await userEvent.click(screen.getByRole('button', { name: `Add ${d}` }));
    expect([...container.querySelectorAll('.slot')].map((s) => s.textContent)).toEqual(['l', 'i', 'k', 'e']);
    expect(container.querySelector('.letter-row__arc')).not.toBeNull();
  });
  it('on the second wrong build fills in the word and sounds it out', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const audio = new FakeAudio();
    const round = { itemId: 'w:mad', word: { text: 'mad', graphemes: ['m', 'a', 'd'] }, tiles: ['d', 'a', 'm', 's', 't'] };
    const { container } = render(<buildAWord.Component rounds={[round]} audio={audio} level="basic" onAnswer={() => {}} onDone={() => {}} />);
    for (const d of ['d', 'a', 'm']) await user.click(screen.getByRole('button', { name: `Add ${d}` }));
    await act(async () => { await vi.advanceTimersByTimeAsync(700); });
    for (const d of ['t', 'a', 's']) await user.click(screen.getByRole('button', { name: `Add ${d}` }));
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect([...container.querySelectorAll('.slot')].map((s) => s.textContent)).toEqual(['m', 'a', 'd']);
    expect(audio.played.slice(-5)).toEqual(['instruction.reveal', 'phoneme.m', 'phoneme.ae', 'phoneme.d', 'word.mad']);
    vi.useRealTimers();
  });
  it('shows an ear, not the word "Listen", when a word has no picture', () => {
    const round = { itemId: 'w:like', word: { text: 'like', graphemes: ['l', 'i_e', 'k'] }, tiles: ['k', 'i_e', 'l'] };
    render(<buildAWord.Component rounds={[round]} audio={new FakeAudio()} level="intermediate" onAnswer={() => {}} onDone={() => {}} />);
    expect(screen.queryByText('Listen')).toBeNull();
    expect(screen.getByRole('button', { name: 'Hear the word like' })).toHaveTextContent('👂');
  });
});

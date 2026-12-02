import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRng } from '@phonix/core';
import { findUnit, GRAPHEMES, knownWordsBefore } from '@phonix/content';
import { FakeAudio } from '../../audio/fakes';
import { buildSlideRounds, soundSlide, type SlideRound } from './index';
import { expectPicture } from '../../test/pictureAssert';

const unit = findUnit('w1-u04')!.unit;
const ctx = { unitId: unit.id, catalog: GRAPHEMES, rng: createRng(2), taughtGraphemes: [], knownWords: knownWordsBefore(unit.id), level: 'intermediate' as const };
const sat: SlideRound = { itemId: 'w:sat', word: { text: 'sat', graphemes: ['s', 'a', 't'] }, options: ['sat', 'pat', 'sap'], pictures: null };

const joinAll = async (round: SlideRound) => {
  for (const id of round.word.graphemes) await userEvent.click(screen.getByRole('button', { name: `Sound ${GRAPHEMES.get(id)!.display}` }));
};

describe('Sound Slide: the child does the blending (review B3)', () => {
  it('uses words with 2 to 4 graphemes and includes the answer', () => {
    const rounds = buildSlideRounds(unit, ctx);
    expect(rounds.length).toBeGreaterThan(0);
    for (const r of rounds) {
      expect(r.word.graphemes.length).toBeGreaterThanOrEqual(2);
      expect(r.options).toContain(r.word.text);
    }
  });
  it('plays each sound as its tile joins, in order, and never says the word before the child answers', async () => {
    const audio = new FakeAudio();
    const onAnswer = vi.fn();
    render(<soundSlide.Component rounds={[sat]} audio={audio} level="intermediate" onAnswer={onAnswer} onDone={() => {}} />);
    expect(screen.getByRole('button', { name: 'Sound a' })).toBeDisabled(); // only the next sound can join
    await joinAll(sat);
    expect(audio.played.filter((k) => k.startsWith('phoneme.'))).toEqual(['phoneme.s', 'phoneme.ae', 'phoneme.t']);
    expect(audio.played).not.toContain('word.sat');
    await userEvent.click(screen.getByRole('button', { name: 'sat' }));
    expect(onAnswer).toHaveBeenCalledWith('w:sat', true);
    expect(audio.played.at(-1)).toBe('word.sat');
  });
  it('hides the letter tiles once the options show, so the answer cannot be matched by eye', async () => {
    render(<soundSlide.Component rounds={[sat]} audio={new FakeAudio()} level="intermediate" onAnswer={() => {}} onDone={() => {}} />);
    expect(screen.queryByRole('button', { name: 'sat' })).toBeNull();
    await joinAll(sat);
    expect(screen.queryByRole('button', { name: /^Sound / })).toBeNull();
    expect(screen.getByRole('button', { name: 'sat' })).toBeInTheDocument();
  });
  it('replays the sounds, not the word, after a miss; on the second miss sounds it out and says it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const audio = new FakeAudio();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<soundSlide.Component rounds={[sat]} audio={audio} level="intermediate" onAnswer={() => {}} onDone={() => {}} />);
    for (const id of sat.word.graphemes) await user.click(screen.getByRole('button', { name: `Sound ${GRAPHEMES.get(id)!.display}` }));
    audio.played.length = 0;
    await user.click(screen.getByRole('button', { name: 'pat' }));
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(audio.played).toEqual(['phoneme.s', 'phoneme.ae', 'phoneme.t']);
    await user.click(screen.getByRole('button', { name: 'sap' }));
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(audio.played.slice(3)).toEqual(['instruction.reveal', 'phoneme.s', 'phoneme.ae', 'phoneme.t', 'word.sat']);
    expect(screen.getByRole('button', { name: 'sat' })).toHaveTextContent('✓');
    vi.useRealTimers();
  });
  it('offers picture options on every Basic round', () => {
    for (const id of ['w1-u04', 'w1-u09', 'w2-u01', 'w2-u02', 'w2-u04', 'w3-u06']) {
      const u = findUnit(id)!.unit;
      const rounds = buildSlideRounds(u, { ...ctx, knownWords: knownWordsBefore(id), level: 'basic' });
      expect(rounds.length, id).toBeGreaterThan(0);
      for (const r of rounds) {
        expect(r.options.length, id).toBe(3);
        expect(r.options.every((o) => r.pictures?.[o]), `${id} ${r.word.text}`).toBe(true);
      }
    }
  });
  it('shows pictures, not written words, on Basic', async () => {
    const pic: SlideRound = { ...sat, pictures: { sat: '🪑', pat: '🫳', sap: '🌳' } };
    render(<soundSlide.Component rounds={[pic]} audio={new FakeAudio()} level="basic" onAnswer={() => {}} onDone={() => {}} />);
    await joinAll(pic);
    expectPicture(screen.getByRole('button', { name: 'sat' }), '🪑');
    expect(screen.queryByText('sat')).toBeNull();
  });
});

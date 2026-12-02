import { describe, expect, it } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import type { Level } from '@phonix/core';
import { renderApp } from '../test/harness';
import { ONE_AT_A_TIME_ABOVE } from './MeetCard';

async function meet(unitId: string, level: Level) {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01' }),
  });
  await app.user.click(await screen.findByRole('button', { name: /ava/i }));
  await act(() => app.store.getState().startLesson(unitId));
  if (app.store.getState().lesson?.step === 'speed') await act(() => app.store.getState().advance());
  return app;
}
const cards = () => document.querySelectorAll('.meet__card');
const presented = (played: readonly string[]) => played.filter((k) => /^(instruction\.(letters-make-sounds|heart-word|tip-)|phoneme\.|word\.)/.test(k));

describe('meet card with more than four sounds', () => {
  it('shows one sound card at a time with "Sound 1 of 5", and Next sound moves on', async () => {
    const { user } = await meet('w1-u10', 'intermediate');
    expect(ONE_AT_A_TIME_ABOVE).toBe(4);
    expect(cards()).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('Sound 1 of 5');
    expect(screen.getByRole('button', { name: 'Hear the sound a' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /i am ready to play/i })).toBeNull();
    await user.click(screen.getByRole('button', { name: /next sound/i }));
    expect(cards()).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('Sound 2 of 5');
    expect(screen.getByRole('button', { name: 'Hear the sound e' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hear the sound a' })).toBeNull();
  });

  it('shows the card\'s grapheme, key word with sound buttons, and tip', async () => {
    await meet('w1-u10', 'intermediate');
    expect(document.querySelector('.meet__card .meet__grapheme')).not.toBeNull();
    await waitFor(() => expect(document.querySelector('.meet__card .sbtn')).not.toBeNull());
    expect(screen.getByText('How to say it')).toBeInTheDocument();
  });

  it('shows the step\'s own continue control only after the last sound, in the same place, and then moves on', async () => {
    const { user, store } = await meet('w1-u10', 'intermediate');
    const control = screen.getByRole('button', { name: /next sound/i });
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: /next sound/i }));
    expect(screen.getByRole('status')).toHaveTextContent('Sound 5 of 5');
    expect(screen.queryByRole('button', { name: /next sound/i })).toBeNull();
    const ready = screen.getByRole('button', { name: /i am ready to play/i });
    expect(ready).toBe(control); // same element: keyboard focus is not lost
    expect(ready.closest('.sticky-go')).not.toBeNull();
    await user.click(ready);
    expect(store.getState().lesson?.step).not.toBe('meet');
  });

  it('puts the heart words on the last sound only', async () => {
    const { user } = await meet('w1-u10', 'intermediate');
    expect(screen.queryByRole('button', { name: /heart word/i })).toBeNull();
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: /next sound/i }));
    expect(screen.getAllByRole('button', { name: /heart word/i }).length).toBeGreaterThan(0);
  });

  it('on Basic, presents the current sound (sound, key word, tip) and the next one after Next sound', async () => {
    const { audio, user } = await meet('w1-u10', 'basic');
    await waitFor(() => expect(presented(audio.played)).toHaveLength(4));
    expect(presented(audio.played)).toEqual(['instruction.letters-make-sounds', 'phoneme.ae', 'word.cat', 'instruction.tip-ae']);
    expect(document.querySelector('.meet__card--now')).not.toBeNull();
    audio.played.length = 0;
    const next = screen.getByRole('button', { name: /next sound/i });
    expect(next).toHaveTextContent('👉');
    await user.click(next);
    await waitFor(() => expect(presented(audio.played).length).toBeGreaterThanOrEqual(3));
    expect(presented(audio.played).slice(0, 3)).toEqual(['phoneme.eh', expect.stringMatching(/^word\./), 'instruction.tip-eh']);
    expect(audio.played).not.toContain('instruction.letters-make-sounds');
  });

  it('on Basic, says the heart words after the last sound', async () => {
    const { audio, user } = await meet('w1-u10', 'basic');
    for (let i = 0; i < 4; i++) await user.click(await screen.findByRole('button', { name: /next sound/i }));
    await waitFor(() => expect(audio.played).toContain('instruction.heart-word'));
  });

  it('keeps the all-at-once layout for four sounds or fewer', async () => {
    await meet('w1-u01', 'intermediate');
    expect(cards()).toHaveLength(4);
    expect(document.querySelector('.meet__progress')).toBeNull();
    expect(screen.queryByRole('button', { name: /next sound/i })).toBeNull();
    expect(screen.getByRole('button', { name: /i am ready to play/i })).toBeInTheDocument();
  });

  it('has no way back on the first sound; from the second on, "Previous sound" returns to the sound before (quiet button, real button)', async () => {
    const { user } = await meet('w1-u10', 'intermediate');
    expect(screen.queryByRole('button', { name: /previous sound/i })).toBeNull();
    await user.click(screen.getByRole('button', { name: /next sound/i }));
    expect(screen.getByRole('status')).toHaveTextContent('Sound 2 of 5');
    const prev = screen.getByRole('button', { name: /previous sound/i });
    expect(prev.tagName).toBe('BUTTON');
    await user.click(prev);
    expect(screen.getByRole('status')).toHaveTextContent('Sound 1 of 5');
    expect(screen.getByRole('button', { name: 'Hear the sound a' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /previous sound/i })).toBeNull();
  });

  it('goes back from the last sound too, and then Next sound is offered again', async () => {
    const { user } = await meet('w1-u10', 'intermediate');
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: /next sound/i }));
    expect(screen.getByRole('button', { name: /i am ready to play/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /previous sound/i }));
    expect(screen.getByRole('status')).toHaveTextContent('Sound 4 of 5');
    expect(screen.getByRole('button', { name: /next sound/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /heart word/i })).toBeNull();
  });

  it('Basic: Previous sound has an icon and a spoken label, says the earlier sound again, and the clips are preloaded', async () => {
    const { audio, user } = await meet('w1-u10', 'basic');
    await user.click(await screen.findByRole('button', { name: /next sound/i }));
    const prev = await screen.findByRole('button', { name: /previous sound/i });
    expect(prev).toHaveTextContent('👈');
    expect(audio.preloaded.flat()).toContain('instruction.label-previous-sound');
    audio.played.length = 0;
    await user.click(prev);
    await waitFor(() => expect(presented(audio.played)).toContain('phoneme.ae'));
    // keyboard focus on it speaks its label (the Basic spoken-label contract)
    await user.click(screen.getByRole('button', { name: /next sound/i }));
    const back = screen.getByRole('button', { name: /previous sound/i });
    act(() => back.blur());
    audio.played.length = 0;
    act(() => back.focus());
    expect(audio.played).toContain('instruction.label-previous-sound');
  });

  it('the Next sound clip is preloaded', async () => {
    const { audio } = await meet('w1-u10', 'basic');
    expect(audio.preloaded.flat()).toContain('instruction.label-next-sound');
  });
});

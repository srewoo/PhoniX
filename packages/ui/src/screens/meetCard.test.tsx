import { describe, expect, it } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import type { Level } from '@phonix/core';
import { renderApp } from '../test/harness';
import { pictureSrc } from '@phonix/content';

async function meet(unitId: string, level: Level) {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01' }),
  });
  await app.user.click(await screen.findByRole('button', { name: /ava/i }));
  await act(() => app.store.getState().startLesson(unitId));
  if (app.store.getState().lesson?.step === 'speed') await act(() => app.store.getState().advance());
  return app;
}

const teaching = (played: readonly string[]) =>
  played.filter((k) => /^(instruction\.(letters-make-sounds|heart-word|meet)|phoneme\.|word\.)/.test(k));

describe('Meet step (review M7, M2)', () => {
  it('on Basic says that letters make sounds, then plays each sound and its key word with a picture', async () => {
    const { audio } = await meet('w1-u02', 'basic');
    await waitFor(() => expect(teaching(audio.played)).toHaveLength(5));
    expect(teaching(audio.played)).toEqual(['instruction.letters-make-sounds', 'phoneme.ih', 'word.pin', 'phoneme.n', 'word.pin']);
    expect(document.querySelector('.meet__picture img')?.getAttribute('src')).toBe(pictureSrc('📌'));
  });
  it('keeps the current spoken line above Basic and does not auto-play the sounds', async () => {
    const { audio } = await meet('w1-u02', 'intermediate');
    await waitFor(() => expect(audio.played).toContain('instruction.meet'));
    expect(audio.played).not.toContain('phoneme.ih');
  });
  it('does not say "tap the card" on a unit with no sound cards (compound words): there is no card to tap', async () => {
    const { audio } = await meet('w7-u01', 'advanced');
    await screen.findByRole('button', { name: /i am ready to play/i });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(audio.played).not.toContain('instruction.meet');
  });
  it('teaches heart words: the tricky part carries a heart, and the word is said', async () => {
    const { audio, user } = await meet('w1-u10', 'basic');
    // The five-vowel unit shows one sound at a time; the heart words come with the last sound.
    for (let i = 0; i < 4; i++) await user.click(await screen.findByRole('button', { name: /next sound/i }));
    const the = await screen.findByRole('button', { name: /heart word the/i });
    expect(the.querySelectorAll('.heart__tricky')).toHaveLength(1);
    expect(the.querySelector('.heart__tricky')?.textContent).toContain('e');
    await waitFor(() => expect(audio.played).toContain('instruction.heart-word'));
    await user.click(the);
    expect(audio.played.at(-1)).toBe('word.the');
  });
  it('keeps the primary button in a sticky footer', async () => {
    await meet('w1-u02', 'basic');
    const go = await screen.findByRole('button', { name: /i am ready to play/i });
    expect(go.closest('.sticky-go')).not.toBeNull();
  });
});

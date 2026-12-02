import { describe, expect, it } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import { emptyProgress, type Level } from '@phonix/core';
import { renderApp } from '../test/harness';
import { challengeFor } from '../state/challengeWord';

async function reward(level: Level, challenge: string | undefined, unitId = 'w4-u01') {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01' }),
  });
  await app.user.click(await screen.findByRole('button', { name: /ava/i }));
  act(() => app.store.setState({
    lastResult: { unitId, progress: emptyProgress('a'), stars: 3, newSticker: false, newOwlItems: [], newBadges: [], challenge },
    screen: { name: 'reward' },
  }));
  return app;
}

describe('challenge word on the reward screen', () => {
  it('Basic: offers the button with an icon; opening it speaks the intro and shows sound buttons', async () => {
    const { audio, user } = await reward('basic', 'plane');
    const open = await screen.findByRole('button', { name: /try the challenge word/i });
    expect(open).toHaveTextContent('🎯');
    await user.click(open);
    await waitFor(() => expect(audio.played).toContain('instruction.challenge-intro'));
    const card = within(screen.getByRole('group', { name: /challenge word/i }));
    expect(card.getByRole('group', { name: /sound buttons for plane/i })).toBeInTheDocument();
    expect(card.getByRole('button', { name: /read plane in chunks/i })).toBeInTheDocument();
    expect(document.querySelector('.sbtn__letter--focus')).not.toBeNull(); // focus colour on the unit's own sound
  });
  it('Basic: opening focuses the card heading, so no button label is spoken over the intro; closing says nothing either', async () => {
    const { audio, user } = await reward('basic', 'plane');
    const open = await screen.findByRole('button', { name: /try the challenge word/i });
    audio.played.length = 0;
    await user.click(open);
    await waitFor(() => expect(audio.played).toContain('instruction.challenge-intro'));
    expect(screen.getByRole('heading', { name: /challenge word/i })).toHaveFocus();
    expect(audio.played).toEqual(['instruction.challenge-intro']); // not "Close", not the offer's label
    audio.played.length = 0;
    await user.click(screen.getByRole('button', { name: /close/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /try the challenge word/i })).toHaveFocus());
    expect(audio.played).not.toContain('instruction.label-challenge');
    expect(audio.played).not.toContain('instruction.label-close');
  });
  it('"Hear the word" plays the word and nothing is scored', async () => {
    const { audio, user, store } = await reward('intermediate', 'plane');
    const before = store.getState().progress;
    await user.click(await screen.findByRole('button', { name: /try the challenge word/i }));
    await user.click(screen.getByRole('button', { name: 'Hear the word' }));
    expect(audio.played.at(-1)).toBe('word.plane');
    expect(store.getState().progress).toBe(before);
    expect(audio.played).not.toContain('instruction.challenge-intro'); // spoken on Basic only
  });
  it('tapping a sound button plays that sound', async () => {
    const { audio, user } = await reward('intermediate', 'plane');
    await user.click(await screen.findByRole('button', { name: /try the challenge word/i }));
    await user.click(screen.getByRole('button', { name: /^p sound$/i }));
    expect(audio.played.at(-1)).toBe('phoneme.p');
  });
  it('closes with the button or Escape and focus returns to the offer', async () => {
    const { user } = await reward('intermediate', 'plane');
    await user.click(await screen.findByRole('button', { name: /try the challenge word/i }));
    await waitFor(() => expect(screen.getByRole('heading', { name: /challenge word/i })).toHaveFocus());
    await user.click(screen.getByRole('button', { name: /close/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /try the challenge word/i })).toHaveFocus());
    await user.click(screen.getByRole('button', { name: /try the challenge word/i }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: /challenge word/i })).toBeNull();
  });
  it('is not offered on Advanced', async () => {
    await reward('advanced', 'plane');
    expect(screen.queryByRole('button', { name: /challenge word/i })).toBeNull();
  });
  it('no word, no button', async () => {
    await reward('basic', undefined);
    await screen.findByRole('button', { name: /back to the map/i });
    expect(screen.queryByRole('button', { name: /challenge word/i })).toBeNull();
  });
});

describe('challengeFor', () => {
  const lesson = { unitId: 'w4-u01', step: 'check' as const, warmup: [], meaning: [], check: [], log: [], startedAt: 1 };
  it('gives a word with a focus sound for a full lesson and none for a check-only redo', () => {
    const word = challengeFor(lesson, 'us');
    expect(word).toBeTruthy();
    expect(challengeFor({ ...lesson, checkOnly: true }, 'us')).toBeUndefined();
  });
  it('is the same word every time for a unit', () => {
    expect(challengeFor(lesson, 'us')).toBe(challengeFor(lesson, 'us'));
  });
});

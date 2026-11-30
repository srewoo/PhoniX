import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderApp } from '../test/harness';

describe('LessonScreen', () => {
  it('shows the meet card with the grapheme and plays its phoneme on tap', async () => {
    const { user, audio, store } = await renderApp(undefined, {
      seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' }),
    });
    await user.click(await screen.findByRole('button', { name: /ava/i }));
    await user.click(screen.getByRole('button', { name: /play s a t p/i }));
    expect(await screen.findByRole('button', { name: /hear the sound s/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /hear the sound s/i }));
    expect(audio.played).toContain('phoneme.s');
    await user.click(screen.getByRole('button', { name: /back to the map/i }));
    expect(store.getState().screen.name).toBe('map');
  });
});

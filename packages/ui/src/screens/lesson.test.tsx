import { describe, expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import type { LessonState, PickRound } from '@phonix/core';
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

  describe('step dots', () => {
    const round: PickRound = { itemId: 'w:ship', prompt: 'word.ship', options: ['ship', 'sip'], answer: 'ship', display: 'word' };
    const base: LessonState = { unitId: 'w1-u03', step: 'meet', warmup: [], meaning: [], check: [], log: [], startedAt: 1_000 };
    async function at(lesson: LessonState) {
      const app = await renderApp(undefined, {
        seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'intermediate', createdAt: '2026-11-01' }),
      });
      await app.user.click(await screen.findByRole('button', { name: /ava/i }));
      act(() => app.store.setState({ lesson, screen: { name: 'lesson' } }));
      return app;
    }
    it('do not count an empty warm-up: the meet card of a first lesson is step 1, not step 2', async () => {
      await at(base);
      expect(screen.getByLabelText('Step 1 of 4')).toBeInTheDocument(); // meet, two games, check
    });
    it('do count a warm-up that has rounds', async () => {
      await at({ ...base, warmup: [round] });
      expect(screen.getByLabelText('Step 2 of 5')).toBeInTheDocument(); // warm-up, meet, two games, check
    });
    it('count only steps that will be shown: no speed, no hunt, no meaning when they are empty or absent', async () => {
      await at({ ...base, step: 'check', check: [round] });
      expect(screen.getByLabelText('Step 4 of 4')).toBeInTheDocument();
    });
  });
});

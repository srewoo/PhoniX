import { describe, expect, it } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '../test/harness';

/** An Advanced explorer in a World 7 prefix lesson, moved on to the meaning step. */
async function meaningStep(unitId = 'w7-u02') {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'advanced', createdAt: '2026-11-01' }),
  });
  await app.user.click(await screen.findByRole('button', { name: /ava/i }));
  await act(() => app.store.getState().startLesson(unitId));
  while (app.store.getState().lesson?.step !== 'meaning') await act(() => app.store.getState().advance());
  return app;
}

describe('meaning step (polish C3)', () => {
  it('a prefix unit lesson has a meaning step between the games and the check', async () => {
    const { store } = await meaningStep();
    const lesson = store.getState().lesson!;
    expect(lesson.meaning.length).toBeGreaterThanOrEqual(2);
    expect(lesson.check.filter((r) => r.itemId.startsWith('m:'))).toHaveLength(1);
    expect(screen.getByRole('list', { name: /step 4 of 5/i })).toBeInTheDocument();
  });
  it('shows and says the word; each choice is a written phrase with its own Hear button', async () => {
    const { store, audio, user } = await meaningStep();
    const round = store.getState().lesson!.meaning[0]!;
    await waitFor(() => expect(audio.played).toContain(round.prompt));
    expect(screen.getByRole('button', { name: `Hear the word ${round.word}` })).toHaveTextContent(round.word!);
    const choices = screen.getByRole('list', { name: /what it means/i });
    for (const id of round.options) {
      const phrase = round.phrases![id]!;
      expect(within(choices).getByRole('button', { name: phrase.text })).toBeInTheDocument();
      await user.click(within(choices).getByRole('button', { name: `Hear ${phrase.text}` }));
      expect(audio.played.slice(-phrase.keys.length)).toEqual(phrase.keys);
    }
  });
  it('a right pick praises and says the meaning; the round goes into the log', async () => {
    const { store, audio, user } = await meaningStep();
    const round = store.getState().lesson!.meaning[0]!;
    const right = round.phrases![round.answer]!;
    await user.click(screen.getByRole('button', { name: right.text }));
    expect(audio.sfxPlayed).toContain('right');
    await waitFor(() => expect(audio.played.slice(-right.keys.length)).toEqual(right.keys));
    expect(store.getState().lesson!.log).toContainEqual({ step: 'meaning', itemId: round.itemId, correct: true });
  });
  it('a lesson for a unit without affix meanings has no meaning step', async () => {
    const app = await renderApp(undefined, {
      seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'advanced', createdAt: '2026-11-01' }),
    });
    await app.user.click(await screen.findByRole('button', { name: /ava/i }));
    await act(() => app.store.getState().startLesson('w7-u05'));
    expect(app.store.getState().lesson!.meaning).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import type { Level } from '@phonix/core';
import { findUnit, storyForUnit } from '@phonix/content';
import { renderApp } from '../test/harness';
import { lessonAudioKeys } from '../state/lessonAudio';

async function meet(unitId: string, level: Level) {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01' }),
  });
  await app.user.click(await screen.findByRole('button', { name: /ava/i }));
  await act(() => app.store.getState().startLesson(unitId));
  if (app.store.getState().lesson?.step === 'speed') await act(() => app.store.getState().advance());
  return app;
}

describe('rule story on the meet card', () => {
  it('Basic: shown open, spoken before the sounds, and can be heard again', async () => {
    const { audio, user } = await meet('w4-u01', 'basic');
    const story = within(await screen.findByRole('complementary', { name: /magic e story/i }));
    expect(story.getByText(/cap is a sleepy word/i)).toBeInTheDocument();
    await waitFor(() => expect(audio.played).toContain('phoneme.ay'));
    expect(audio.played.indexOf('instruction.story-magic-a')).toBeLessThan(audio.played.indexOf('instruction.letters-make-sounds'));
    expect(audio.played[0]).toBe('instruction.story-magic-a');
    await user.click(story.getByRole('button', { name: /hear the story again/i }));
    expect(audio.played.at(-1)).toBe('instruction.story-magic-a');
    expect(story.getByRole('button', { name: /hear the story again/i })).toHaveTextContent('📖');
  });
  it('shows a before / after pair with a tap-to-hear button on each word', async () => {
    const { audio, user } = await meet('w4-u01', 'basic');
    const pair = await screen.findByRole('group', { name: /before and after: cap, cape/i });
    await user.click(within(pair).getByRole('button', { name: 'cap' }));
    expect(audio.played.at(-1)).toBe('word.cap');
    await user.click(within(pair).getByRole('button', { name: 'cape' }));
    expect(audio.played.at(-1)).toBe('word.cape');
  });
  it('Intermediate: closed until asked for, not auto-spoken, then opens with the text and a replay control', async () => {
    const { audio, user } = await meet('w6-u01', 'intermediate');
    const toggle = await screen.findByRole('button', { name: /soft c story/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/the letter c is a shy one/i)).toBeNull();
    await waitFor(() => expect(audio.played).toContain('instruction.meet'));
    expect(audio.played).not.toContain('instruction.story-soft-c');
    await user.click(toggle);
    expect(screen.getByText(/the letter c is a shy one/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /hear the story again/i }));
    expect(audio.played.at(-1)).toBe('instruction.story-soft-c');
    await user.click(screen.getByRole('button', { name: /hide the story/i }));
    expect(screen.queryByText(/the letter c is a shy one/i)).toBeNull();
  });
  it('a unit with no rule has no story', async () => {
    await meet('w1-u02', 'basic');
    await screen.findByRole('button', { name: /i am ready to play/i });
    expect(screen.queryByRole('complementary')).toBeNull();
  });
  it('single-word examples have one button each', async () => {
    const { audio, user } = await meet('w6-u02', 'advanced');
    await user.click(await screen.findByRole('button', { name: /soft g story/i }));
    await user.click(within(screen.getByRole('complementary')).getByRole('button', { name: 'gem' }));
    expect(audio.played.at(-1)).toBe('word.gem');
  });
  it('preloads the story line, its words and the replay label', () => {
    const ref = findUnit('w4-u02')!;
    const keys = lessonAudioKeys(ref.unit, { unitId: 'w4-u02', step: 'meet', warmup: [], meaning: [], check: [], log: [], startedAt: 1 });
    const story = storyForUnit('w4-u02')!;
    expect(keys).toEqual(expect.arrayContaining(['instruction.story-magic-i', 'instruction.label-hear-story', 'word.kit', 'word.kite', 'word.pin', 'word.pine']));
    expect(story.id).toBe('magic-i');
  });
});

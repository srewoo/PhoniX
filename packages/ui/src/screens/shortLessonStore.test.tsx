import { describe, expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import type { Level } from '@phonix/core';
import { renderApp } from '../test/harness';

async function start(level: Level, extra: { shortLessons?: boolean } = {}) {
  const app = await renderApp(undefined, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level, createdAt: '2026-11-01', ...extra }),
  });
  await app.user.click(await screen.findByRole('button', { name: /ava/i }));
  await act(() => app.store.getState().startLesson('w1-u01'));
  return app;
}

describe('short lessons in the lesson flow', () => {
  it('Basic starts a short lesson by default (including an existing profile that never chose)', async () => {
    expect((await start('basic')).store.getState().lesson?.short).toBe(true);
  });
  it('Intermediate and Advanced start full lessons; an explicit choice wins either way', async () => {
    expect((await start('intermediate')).store.getState().lesson?.short).toBeUndefined();
    expect((await start('advanced', { shortLessons: true })).store.getState().lesson?.short).toBe(true);
    expect((await start('basic', { shortLessons: false })).store.getState().lesson?.short).toBeUndefined();
  });
  it('a lesson started short stays short if the setting changes mid-lesson (and the reverse)', async () => {
    const { store } = await start('basic');
    await act(() => store.getState().updateProfile('a', { shortLessons: false }));
    act(() => store.setState({ lesson: { ...store.getState().lesson!, step: 'game1' } }));
    await act(() => store.getState().advance());
    expect(store.getState().lesson?.step).toBe('check');
    const full = await start('intermediate');
    await act(() => full.store.getState().updateProfile('a', { shortLessons: true }));
    act(() => full.store.setState({ lesson: { ...full.store.getState().lesson!, step: 'game1' } }));
    await act(() => full.store.getState().advance());
    expect(full.store.getState().lesson?.step).toBe('game2');
  });
  it('only the first game counts as played; the check is scored as usual', async () => {
    const { store } = await start('basic');
    const lesson = store.getState().lesson!;
    act(() => store.setState({ lesson: { ...lesson, step: 'check', log: lesson.check.map((r) => ({ step: 'check' as const, itemId: r.itemId, correct: true })) } }));
    await act(() => store.getState().advance());
    expect(store.getState().lastResult?.stars).toBe(3);
    expect(store.getState().progress?.gamesPlayed).toHaveLength(1);
  });
});

import { describe, expect, it } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import { notePractise, type Level } from '@phonix/core';
import { renderApp } from '../../test/harness';

interface Seed { readonly level: Level; readonly shortLessons?: boolean; readonly grownUpListening?: boolean }
async function openParent(seed: Seed = { level: 'basic' }, practise = false) {
  const ctx = await renderApp(undefined, {
    seed: async (repo) => {
      await repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', createdAt: '2026-11-01', ...seed });
      if (practise) {
        await repo.updateProgress('a', (p) => notePractise(notePractise(notePractise(p, 'sh', 10), 'th', 20), 'sh', 30));
      }
    },
  });
  await screen.findByRole('heading', { name: /who is learning/i });
  ctx.store.getState().go({ name: 'parent' });
  await screen.findByRole('heading', { name: /grown-ups/i });
  return ctx;
}

describe('grown-ups area: lesson settings', () => {
  it('Short lessons is on for an existing Basic profile that never chose, and off for the other levels', async () => {
    const { user } = await openParent({ level: 'basic' });
    await user.click(screen.getByRole('tab', { name: /explorers/i }));
    expect(screen.getByRole('checkbox', { name: /short lessons/i })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /i sit with my child/i })).not.toBeChecked();
  });
  it.each(['intermediate', 'advanced'] as const)('Short lessons is off for %s', async (level) => {
    const { user } = await openParent({ level });
    await user.click(screen.getByRole('tab', { name: /explorers/i }));
    expect(screen.getByRole('checkbox', { name: /short lessons/i })).not.toBeChecked();
  });
  it('a grown-up can turn Short lessons off and on, and the choice is saved', async () => {
    const { user, store, deps } = await openParent({ level: 'basic' });
    await user.click(screen.getByRole('tab', { name: /explorers/i }));
    await user.click(screen.getByRole('checkbox', { name: /short lessons/i }));
    expect(screen.getByRole('checkbox', { name: /short lessons/i })).not.toBeChecked();
    expect((await deps.repo.profiles())[0]?.shortLessons).toBe(false);
    expect(store.getState().profiles[0]?.shortLessons).toBe(false);
    await user.click(screen.getByRole('checkbox', { name: /short lessons/i }));
    expect((await deps.repo.profiles())[0]?.shortLessons).toBe(true);
  });
  it('a grown-up can turn on "I sit with my child" (off by default) and it is saved', async () => {
    const { user, deps } = await openParent({ level: 'intermediate' });
    await user.click(screen.getByRole('tab', { name: /explorers/i }));
    await user.click(screen.getByRole('checkbox', { name: /i sit with my child/i }));
    expect((await deps.repo.profiles())[0]?.grownUpListening).toBe(true);
  });
  it('an explicit choice survives a level change; no choice keeps following the level', async () => {
    const { store, deps } = await openParent({ level: 'basic', shortLessons: false });
    await act(() => store.getState().selectProfile('a'));
    await act(() => store.getState().setLevel('intermediate'));
    await act(() => store.getState().setLevel('basic'));
    expect((await deps.repo.profiles())[0]?.shortLessons).toBe(false);
  });
});

describe('grown-ups area: How to help', () => {
  it('is a tab with 6 to 8 tips, text only, and the home points to it', async () => {
    const { user } = await openParent();
    await user.click(screen.getByRole('button', { name: /read how to help/i }));
    const panel = screen.getByRole('tabpanel');
    expect(screen.getByRole('tab', { name: /how to help/i })).toHaveAttribute('aria-selected', 'true');
    const tips = within(panel).getAllByRole('listitem');
    expect(tips.length).toBeGreaterThanOrEqual(6);
    expect(tips.length).toBeLessThanOrEqual(8);
    expect(panel).toHaveTextContent(/"mmm", not "muh"/);
    expect(panel.querySelector('audio, button')).toBeNull();
  });
});

describe('grown-ups area: sounds to practise', () => {
  it('lists the sounds most recent first and Clear empties the list', async () => {
    const { user, deps } = await openParent({ level: 'basic' }, true);
    const line = await screen.findByText(/sounds to practise/i);
    expect(line).toHaveTextContent('Sounds to practise: sh (2), th');
    await user.click(screen.getByRole('button', { name: /clear list for ava/i }));
    expect(screen.queryByText(/sounds to practise/i)).toBeNull();
    expect((await deps.repo.progress('a')).practise).toBeUndefined();
  });
  it('shows nothing when no sound was marked', async () => {
    await openParent();
    await screen.findByText(/sounds to revisit/i);
    expect(screen.queryByText(/sounds to practise/i)).toBeNull();
  });
});

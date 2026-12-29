import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { emptyProgress, type ProgressRepo } from '@phonix/core';
import { renderApp } from '../../test/harness';

const days = ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05'];
async function seed(repo: ProgressRepo) {
  await repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' });
  await repo.saveProfile({ id: 'b', name: 'Ben', owlColour: 'peach', level: 'intermediate', createdAt: '2026-11-01' });
  await repo.saveProgress({ ...emptyProgress('a'), playDays: days });
}
async function openParent(saveFile = vi.fn(async () => undefined)) {
  const ctx = await renderApp(undefined, { seed, saveFile });
  await screen.findByRole('heading', { name: /who is learning/i });
  ctx.store.getState().go({ name: 'parent' });
  await screen.findByRole('heading', { name: /for grown-ups/i });
  return { ...ctx, saveFile };
}

afterEach(() => vi.restoreAllMocks());

describe('Class tab', () => {
  it('lists every explorer and saves the table as CSV', async () => {
    const { user, saveFile } = await openParent();
    await user.click(screen.getByRole('tab', { name: 'Class' }));
    const table = await screen.findByRole('table');
    expect(within(table).getByRole('rowheader', { name: /ava/i })).toBeInTheDocument();
    expect(within(table).getByRole('rowheader', { name: /ben/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /csv/i }));
    await waitFor(() => expect(saveFile).toHaveBeenCalledWith('phonix-class-2026-11-30.csv', expect.stringContaining('Ava'), 'text/csv'));
  });
  it('a picked lesson shows on that child\'s map only', async () => {
    const { user, store } = await openParent();
    await user.click(screen.getByRole('tab', { name: 'Class' }));
    await user.selectOptions(await screen.findByLabelText('For'), 'Ben');
    await user.selectOptions(screen.getByLabelText('Lesson'), 'w2-u01');
    await user.click(screen.getByRole('button', { name: /pick this lesson/i }));
    expect(await screen.findByText(/lesson picked for ben/i)).toBeInTheDocument();
    await store.getState().selectProfile('b');
    expect(await screen.findByRole('heading', { name: /picked for you/i })).toBeInTheDocument();
    await store.getState().selectProfile('a');
    await waitFor(() => expect(screen.queryByRole('heading', { name: /picked for you/i })).toBeNull());
  });
});

describe('Backup reminder', () => {
  it('shows after five days of play with no backup and leads to the backup panel', async () => {
    const { user, store } = await openParent();
    expect(await screen.findByText(/5 days of play are only on this device/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /save a backup/i }));
    expect(await screen.findByRole('heading', { name: /^backup$/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /save a backup/i }));
    await waitFor(() => expect(store.getState().household.lastBackupOn).toBe('2026-11-30'));
    await user.click(screen.getByRole('tab', { name: 'Progress' }));
    expect(screen.queryByText(/only on this device\./i)).toBeNull();
  });
});

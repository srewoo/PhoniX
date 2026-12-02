import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { vi } from 'vitest';
import { renderApp } from '../../test/harness';

async function openParent() {
  const ctx = await renderApp(undefined, {
    seed: async (repo) => {
      await repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' });
      await repo.saveProgress({ ...(await repo.progress('a')), unitResults: { 'w1-u01': { bestStars: 2, attempts: 1, masteredOn: null } },
        srs: { 'g:s': { itemId: 'g:s', box: 1, dueOn: '2026-12-01' } } });
    },
  });
  await screen.findByRole('heading', { name: /who is learning/i }); // wait for init to settle
  ctx.store.getState().go({ name: 'parent' });
  await screen.findByRole('heading', { name: /grown-ups/i });
  return ctx;
}

describe('ParentArea', () => {
  it('shows progress and sounds to revisit', async () => {
    await openParent();
    expect(await screen.findByText(/1 of 10 units/i)).toBeInTheDocument();
    expect(screen.getByText(/sounds to revisit/i)).toHaveTextContent(/sounds to revisit: s/i);
  });
  it('changes the accent', async () => {
    const { user, store } = await openParent();
    await user.click(screen.getByRole('tab', { name: /settings/i }));
    await user.click(screen.getByRole('radio', { name: /uk english/i }));
    expect(store.getState().household.accent).toBe('uk');
  });
  it('deleting all data needs an inline confirmation', async () => {
    const { user, store } = await openParent();
    await user.click(screen.getByRole('tab', { name: /privacy/i }));
    await user.click(screen.getByRole('button', { name: /delete all data/i }));
    expect(store.getState().profiles).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: /yes, delete everything/i }));
    expect(store.getState().screen.name).toBe('onboarding');
  });
  it('tabs use roving tabindex and arrow keys move focus', async () => {
    const { user } = await openParent();
    const progress = screen.getByRole('tab', { name: /progress/i });
    expect(progress).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: /settings/i })).toHaveAttribute('tabindex', '-1');
    progress.focus();
    await user.keyboard('{ArrowRight}');
    const settings = screen.getByRole('tab', { name: /settings/i });
    expect(settings).toHaveAttribute('aria-selected', 'true');
    expect(settings).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: /diagnostics/i })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(progress).toHaveFocus();
  });
  it('deleting one explorer asks first and keeps others untouched', async () => {
    const { user, store } = await openParent();
    await user.click(screen.getByRole('tab', { name: /explorers/i }));
    await user.click(screen.getByRole('button', { name: /delete ava/i }));
    expect(store.getState().profiles).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: /keep/i }));
    expect(store.getState().profiles).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: /delete ava/i }));
    await user.click(screen.getByRole('button', { name: /yes, delete/i }));
    await screen.findByText(/no explorers yet/i);
    expect(store.getState().profiles).toHaveLength(0);
  });
  it('lists diagnostics and clears them', async () => {
    const { user, deps } = await openParent();
    await deps.diagnostics.record('audio-missing', 'word.cat (us)');
    await user.click(screen.getByRole('tab', { name: /diagnostics/i }));
    expect(await screen.findByText(/audio-missing, word\.cat/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /clear this list/i }));
    expect(await screen.findByText(/no problems recorded/i)).toBeInTheDocument();
  });
  it('privacy text makes only claims that are true', async () => {
    const { user } = await openParent();
    await user.click(screen.getByRole('tab', { name: /privacy/i }));
    expect(screen.getByText(/packaged with the app. nothing about your child leaves this device/i)).toBeInTheDocument();
    expect(screen.queryByText(/no network requests/i)).not.toBeInTheDocument();
  });
  it('a failed save shows a calm alert and records a diagnostic', async () => {
    const { user, store, deps } = await openParent();
    store.setState({ updateHousehold: () => Promise.reject(new Error('disk full')) });
    await user.click(screen.getByRole('tab', { name: /settings/i }));
    await user.click(screen.getByRole('radio', { name: /uk english/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That did not save. Please try again.');
    expect((await deps.diagnostics.list()).some((e) => e.kind === 'parent-action-failed')).toBe(true);
  });
  it('a failed delete-all keeps the confirm panel open and shows the alert', async () => {
    const { user, store } = await openParent();
    store.setState({ deleteAllData: () => Promise.reject(new Error('nope')) });
    await user.click(screen.getByRole('tab', { name: /privacy/i }));
    await user.click(screen.getByRole('button', { name: /delete all data/i }));
    await user.click(screen.getByRole('button', { name: /yes, delete everything/i }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /yes, delete everything/i })).toBeInTheDocument();
  });
  it('a failed explorer delete keeps the confirm panel open', async () => {
    const { user, store } = await openParent();
    store.setState({ deleteProfile: () => Promise.reject(new Error('nope')) });
    await user.click(screen.getByRole('tab', { name: /explorers/i }));
    await user.click(screen.getByRole('button', { name: /delete ava/i }));
    await user.click(screen.getByRole('button', { name: /yes, delete/i }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /yes, delete/i })).toBeInTheDocument();
  });
  it('shows an error state when diagnostics cannot be read', async () => {
    const { user, deps } = await openParent();
    vi.spyOn(deps.diagnostics, 'list').mockRejectedValue(new Error('x'));
    await user.click(screen.getByRole('tab', { name: /diagnostics/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be read/i);
  });
});

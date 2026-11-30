import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderApp } from '../test/harness';

describe('first run', () => {
  it('lets a child pick an owl colour and level, then shows the map', async () => {
    const { user, store } = await renderApp();
    expect(await screen.findByRole('heading', { name: /hello/i })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /mint owl/i }));
    await user.click(screen.getByRole('radio', { name: /basic/i }));
    await user.click(screen.getByRole('button', { name: /start my adventure/i }));
    expect(store.getState().screen.name).toBe('map');
  });
  it('profile picker lists explorers by name and owl', async () => {
    await renderApp(undefined, {
      seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' }),
    });
    expect(await screen.findByRole('button', { name: /ava/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add an explorer/i })).toBeInTheDocument();
  });
  it('shows a calm retry screen when startup fails, then recovers', async () => {
    const { user, deps, store } = await renderApp(undefined, {});
    vi.spyOn(deps.repo, 'household').mockRejectedValueOnce(new Error('boom'));
    await store.getState().init();
    expect(await screen.findByText(/your progress is safe/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(store.getState().screen.name).toBe('onboarding');
  });
});

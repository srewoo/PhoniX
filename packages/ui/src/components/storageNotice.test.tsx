import { describe, expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import { renderApp } from '../test/harness';

const NOTICE = /progress is not being saved on this device right now/i;

describe('StorageNotice (spec section 12)', () => {
  it('shows a calm grown-up notice outside the parent gate when storage could not open, and can be dismissed', async () => {
    const { user } = await renderApp(undefined, { persistent: false });
    expect(await screen.findByText(NOTICE)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(screen.getByRole('button', { name: /ok, got it/i }));
    expect(screen.queryByText(NOTICE)).toBeNull();
  });
  it('appears when storage fails mid-session and stays dismissed for the session', async () => {
    const { store, user } = await renderApp();
    await screen.findByRole('heading');
    expect(screen.queryByText(NOTICE)).toBeNull();
    await act(async () => { await store.getState().storageLost(new Error('QuotaExceededError')); });
    expect(screen.getByText(NOTICE)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /ok, got it/i }));
    await act(async () => { await store.getState().storageLost(new Error('again')); });
    expect(screen.queryByText(NOTICE)).toBeNull();
  });
});

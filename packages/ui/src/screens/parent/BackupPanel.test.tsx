import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderApp } from '../../test/harness';

async function openPrivacy() {
  const ctx = await renderApp(undefined, {
    seed: async (repo) => {
      await repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' });
    },
  });
  await screen.findByRole('heading', { name: /who is learning/i });
  ctx.store.getState().go({ name: 'parent' });
  await screen.findByRole('heading', { name: /grown-ups/i });
  await ctx.user.click(screen.getByRole('tab', { name: /privacy/i }));
  return ctx;
}

const fileInput = () => screen.getByLabelText('Backup file') as HTMLInputElement;
const jsonFile = (text: string, name = 'b.json') => new File([text], name, { type: 'application/json' });

afterEach(() => { vi.restoreAllMocks(); delete (globalThis as { Capacitor?: unknown }).Capacitor; });

describe('BackupPanel', () => {
  it('says what the microphone does and mentions backups', async () => {
    await openPrivacy();
    expect(screen.getByText(/microphone is off unless a grown-up turns on the read-aloud check/i)).toBeInTheDocument();
    expect(screen.getByText(/a backup is a file you save yourself/i)).toBeInTheDocument();
  });
  it('saves a dated .json file through a blob link', async () => {
    const { user } = await openPrivacy();
    const create = vi.fn(() => 'blob:x');
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() });
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { names.push(this.download); });
    await user.click(screen.getByRole('button', { name: /save a backup/i }));
    await waitFor(() => expect(names).toHaveLength(1));
    expect(names[0]).toMatch(/^phonix-backup-\d{4}-\d{2}-\d{2}\.json$/);
    expect(create).toHaveBeenCalledTimes(1);
  });
  it('shows a plain error when the download fails', async () => {
    const { user } = await openPrivacy();
    Object.assign(URL, { createObjectURL: () => { throw new Error('blocked'); }, revokeObjectURL: vi.fn() });
    await user.click(screen.getByRole('button', { name: /save a backup/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be saved/i);
  });
  it('hides the save button inside the Android shell', async () => {
    (globalThis as { Capacitor?: unknown }).Capacitor = { isNativePlatform: () => true };
    await openPrivacy();
    expect(screen.queryByRole('button', { name: /save a backup/i })).toBeNull();
    expect(screen.getByText(/not available in the android app/i)).toBeInTheDocument();
  });
  it('restores only after the confirm step, then goes to the profiles screen', async () => {
    const { user, store } = await openPrivacy();
    const json = await store.getState().exportData();
    await store.getState().deleteAllData();
    await store.getState().go({ name: 'parent' });
    await screen.findByRole('heading', { name: /grown-ups/i });
    await user.click(screen.getByRole('tab', { name: /privacy/i }));
    await user.upload(fileInput(), jsonFile(json));
    expect(await screen.findByText(/replaces every explorer and all progress/i)).toBeInTheDocument();
    expect(store.getState().profiles).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: /^yes$/i }));
    await waitFor(() => expect(store.getState().profiles).toHaveLength(1));
  });
  it('Keep my data drops the chosen file without restoring', async () => {
    const { user, store } = await openPrivacy();
    await user.upload(fileInput(), jsonFile(await store.getState().exportData()));
    await user.click(await screen.findByRole('button', { name: /keep my data/i }));
    expect(screen.queryByText(/replaces every explorer/i)).toBeNull();
    expect(store.getState().profiles).toHaveLength(1);
  });
  it.each([['not json'], ['{"app":"other","format":1}']])('refuses an invalid file (%s) before asking to replace anything, and keeps the data', async (bad) => {
    const { user, store } = await openPrivacy();
    await user.upload(fileInput(), jsonFile(bad));
    expect(await screen.findByRole('alert')).toHaveTextContent(/not a phonix backup/i);
    expect(screen.queryByText(/replaces every explorer/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /^yes$/i })).toBeNull();
    expect(store.getState().profiles).toHaveLength(1);
  });
  it('the confirm step names the explorers in the backup', async () => {
    const { user, store } = await openPrivacy();
    const names = store.getState().profiles.map((p) => p.name || `${p.owlColour} owl`);
    await user.upload(fileInput(), jsonFile(await store.getState().exportData()));
    expect(await screen.findByText(/replaces every explorer/i)).toHaveTextContent(`(${names.join(', ')})`);
  });
  it('refuses an oversize file before reading it', async () => {
    const { user } = await openPrivacy();
    const big = jsonFile('{}');
    Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 });
    await user.upload(fileInput(), big);
    expect(await screen.findByRole('alert')).toHaveTextContent(/too big/i);
    expect(screen.queryByRole('button', { name: /^yes$/i })).toBeNull();
  });
});

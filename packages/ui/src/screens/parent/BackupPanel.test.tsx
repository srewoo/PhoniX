import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import type { SaveFile } from '../../state/deps';
import { renderApp } from '../../test/harness';

async function openPrivacy(saveFile?: SaveFile) {
  const ctx = await renderApp(undefined, {
    saveFile,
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
const chooseReplace = async (user: { click(e: Element): Promise<void> }) => user.click(await screen.findByRole('button', { name: /replace everything instead/i }));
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
  it('uses the phone\'s own way to save when the app provides one, and remembers the day', async () => {
    (globalThis as { Capacitor?: unknown }).Capacitor = { isNativePlatform: () => true };
    const saveFile = vi.fn(async () => undefined);
    const { user, store } = await openPrivacy(saveFile);
    await user.click(screen.getByRole('button', { name: /save a backup/i }));
    await waitFor(() => expect(store.getState().household.lastBackupOn).toBe('2026-11-30'));
    expect(saveFile).toHaveBeenCalledWith('phonix-backup-2026-11-30.json', expect.stringContaining('"phonix"'), 'application/json');
  });
  it('combines a backup with this device and keeps what is here', async () => {
    const { user, store, deps } = await openPrivacy();
    const other = JSON.parse(await store.getState().exportData()) as { profiles: { id: string; name: string }[]; progress: Record<string, unknown> };
    other.profiles = [{ ...other.profiles[0]!, id: 'b', name: 'Ben' }];
    other.progress = {};
    await user.upload(fileInput(), jsonFile(JSON.stringify(other)));
    await user.click(await screen.findByRole('button', { name: /^combine$/i }));
    await waitFor(() => expect(store.getState().profiles.map((p) => p.name)).toEqual(['Ava', 'Ben']));
    expect(await deps.repo.profiles()).toHaveLength(2);
  });
  it('says so inside an Android app that cannot save files', async () => {
    (globalThis as { Capacitor?: unknown }).Capacitor = { isNativePlatform: () => true };
    await openPrivacy();
    expect(screen.queryByRole('button', { name: /save a backup/i })).toBeNull();
    expect(screen.getByText(/does not work in this version of the android app/i)).toBeInTheDocument();
  });
  it('restores only after the confirm step, then goes to the profiles screen', async () => {
    const { user, store } = await openPrivacy();
    const json = await store.getState().exportData();
    await store.getState().deleteAllData();
    await store.getState().go({ name: 'parent' });
    await screen.findByRole('heading', { name: /grown-ups/i });
    await user.click(screen.getByRole('tab', { name: /privacy/i }));
    await user.upload(fileInput(), jsonFile(json));
    await chooseReplace(user);
    expect(await screen.findByText(/replaces every explorer and all progress/i)).toBeInTheDocument();
    expect(store.getState().profiles).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: /^yes, replace$/i }));
    await waitFor(() => expect(store.getState().profiles).toHaveLength(1));
  });
  it('Keep my data drops the chosen file without restoring', async () => {
    const { user, store } = await openPrivacy();
    await user.upload(fileInput(), jsonFile(await store.getState().exportData()));
    await chooseReplace(user);
    await user.click(await screen.findByRole('button', { name: /keep my data/i }));
    expect(screen.queryByText(/replaces every explorer/i)).toBeNull();
    expect(store.getState().profiles).toHaveLength(1);
  });
  it.each([['not json'], ['{"app":"other","format":1}']])('refuses an invalid file (%s) before asking to replace anything, and keeps the data', async (bad) => {
    const { user, store } = await openPrivacy();
    await user.upload(fileInput(), jsonFile(bad));
    expect(await screen.findByRole('alert')).toHaveTextContent(/not a phonix backup/i);
    expect(screen.queryByText(/replaces every explorer/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /^yes, replace$/i })).toBeNull();
    expect(store.getState().profiles).toHaveLength(1);
  });
  it('the confirm step names the explorers in the backup', async () => {
    const { user, store } = await openPrivacy();
    const names = store.getState().profiles.map((p) => p.name || `${p.owlColour} owl`);
    await user.upload(fileInput(), jsonFile(await store.getState().exportData()));
    await chooseReplace(user);
    expect(await screen.findByText(/replaces every explorer/i)).toHaveTextContent(`(${names.join(', ')})`);
  });
  it('refuses an oversize file before reading it', async () => {
    const { user } = await openPrivacy();
    const big = jsonFile('{}');
    Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 });
    await user.upload(fileInput(), big);
    expect(await screen.findByRole('alert')).toHaveTextContent(/too big/i);
    expect(screen.queryByRole('button', { name: /^yes, replace$/i })).toBeNull();
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import { notePractise, type Level } from '@phonix/core';
import { renderApp } from '../../test/harness';
import * as rec from '../../speech/onDeviceRecognition';

vi.mock('../../speech/onDeviceRecognition', async (orig) => ({
  ...(await orig<typeof import('../../speech/onDeviceRecognition')>()),
  micCheckSupport: vi.fn(),
  installSpeechPack: vi.fn(),
}));
const support = vi.mocked(rec.micCheckSupport);
const install = vi.mocked(rec.installSpeechPack);
beforeEach(() => { support.mockReset().mockResolvedValue('unavailable'); install.mockReset(); });

interface Seed { readonly level: Level; readonly micCheck?: boolean; readonly theme?: 'playful' | 'calm'; readonly shortLessons?: boolean; readonly grownUpListening?: boolean }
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

describe('grown-ups area: microphone check', () => {
  const MIC = /read-aloud check with the microphone \(on this device only\)/i;
  it('is off by default, and a grown-up can turn it on when the device supports it', async () => {
    support.mockResolvedValue('available');
    const { user, deps } = await openParent({ level: 'intermediate' });
    await user.click(screen.getByRole('tab', { name: /explorers/i }));
    const box = screen.getByRole('checkbox', { name: MIC });
    expect(box).not.toBeChecked();
    expect(box).toBeDisabled(); // nothing is asked until the grown-up checks the device
    expect(support).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /check this device for on-device speech/i }));

    await waitFor(() => expect(box).toBeEnabled());
    await user.click(box);
    expect((await deps.repo.profiles())[0]?.micCheck).toBe(true);
    expect(support).toHaveBeenCalledWith('en-US');
  });
  it('is disabled with the reason shown when the device cannot recognise speech on the device', async () => {
    const { user } = await openParent({ level: 'intermediate' });
    await user.click(screen.getByRole('tab', { name: /explorers/i }));
    await user.click(screen.getByRole('button', { name: /check this device for on-device speech/i }));
    expect(await screen.findByText(/not available: .*nothing is ever sent away/i)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: MIC })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /download the speech pack/i })).toBeNull();
  });
  it('a switch that is already on can always be turned off', async () => {
    const { user, deps } = await openParent({ level: 'intermediate', micCheck: true });
    await user.click(screen.getByRole('tab', { name: /explorers/i }));
    await user.click(screen.getByRole('checkbox', { name: MIC }));
    expect((await deps.repo.profiles())[0]?.micCheck).toBe(false);
  });
  it('downloadable: offers the pack, installs it, then re-checks and enables the switch', async () => {
    support.mockResolvedValueOnce('downloadable').mockResolvedValue('available');
    install.mockResolvedValue(true);
    const { user } = await openParent({ level: 'intermediate' });
    await user.click(screen.getByRole('tab', { name: /explorers/i }));
    await user.click(screen.getByRole('button', { name: /check this device for on-device speech/i }));
    expect(screen.getByRole('checkbox', { name: MIC })).toBeDisabled();
    await user.click(await screen.findByRole('button', { name: /download the speech pack \(about 50 mb, once\)/i }));
    expect(install).toHaveBeenCalledWith('en-US');
    await waitFor(() => expect(screen.getByRole('checkbox', { name: MIC })).toBeEnabled());
    expect(screen.queryByRole('button', { name: /download the speech pack/i })).toBeNull();
  });
  it('a failed download says so and keeps the button', async () => {
    support.mockResolvedValue('downloadable');
    install.mockResolvedValue(false);
    const { user } = await openParent({ level: 'intermediate' });
    await user.click(screen.getByRole('tab', { name: /explorers/i }));
    await user.click(screen.getByRole('button', { name: /check this device for on-device speech/i }));
    await user.click(await screen.findByRole('button', { name: /download the speech pack/i }));
    expect(await screen.findByText(/did not finish/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /download the speech pack/i })).toBeEnabled();
  });
});

describe('grown-ups area: look (theme)', () => {
  it('shows the level default (Playful for Basic, Calm for Advanced) and saves a choice', async () => {
    const { user, deps } = await openParent({ level: 'advanced' });
    await user.click(screen.getByRole('tab', { name: /explorers/i }));
    expect(screen.getByRole('radio', { name: /calm \(ages 9-12\)/i })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: /playful \(ages 4-8\)/i }));
    expect((await deps.repo.profiles())[0]?.theme).toBe('playful');
    expect(screen.getByRole('radio', { name: /playful/i })).toBeChecked();
  });
  it('an explicit choice wins over the level', async () => {
    const { user } = await openParent({ level: 'basic', theme: 'calm' });
    await user.click(screen.getByRole('tab', { name: /explorers/i }));
    expect(screen.getByRole('radio', { name: /calm/i })).toBeChecked();
  });
});

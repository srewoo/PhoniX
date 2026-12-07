import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import type { Level } from '@phonix/core';
import { renderApp } from '../test/harness';
import { MicCheck } from './MicCheck';
import * as rec from '../speech/onDeviceRecognition';

vi.mock('../speech/onDeviceRecognition', async (orig) => ({
  ...(await orig<typeof import('../speech/onDeviceRecognition')>()),
  micCheckSupport: vi.fn(),
  globalCtor: vi.fn(),
  listenForWord: vi.fn(),
}));
const support = vi.mocked(rec.micCheckSupport);
const ctor = vi.mocked(rec.globalCtor);
/** Any non-null value: MicCheck only feature-detects the API, it never constructs it itself. */
const FAKE_CTOR = {} as unknown as rec.RecognizerCtor;
const listen = vi.mocked(rec.listenForWord);

async function setup(opts: { micCheck?: boolean; level?: Level } = {}) {
  const app = await renderApp(<MicCheck word="plane" />, {
    seed: (repo) => repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: opts.level ?? 'intermediate', createdAt: '2026-11-01', ...(opts.micCheck === undefined ? {} : { micCheck: opts.micCheck }) }),
  });
  await act(async () => { await app.store.getState().init(); await app.store.getState().selectProfile('a'); });
  return app;
}

beforeEach(() => { support.mockReset(); listen.mockReset(); ctor.mockReset().mockReturnValue(FAKE_CTOR); });

describe('MicCheck', () => {
  it('renders nothing when the grown-up has not turned it on', async () => {
    await setup({});
    await act(async () => {});
    expect(screen.queryByRole('button', { name: /read it to me/i })).toBeNull();
  });
  it('renders nothing when the on-device API is missing (old Chrome, Android WebView), even if turned on', async () => {
    ctor.mockReturnValue(null);
    await setup({ micCheck: true });
    await act(async () => {});
    expect(screen.queryByRole('button', { name: /read it to me/i })).toBeNull();
  });
  it('never asks SpeechRecognition.available() itself (it can crash the page in some Chromium builds)', async () => {
    listen.mockResolvedValue({ heard: true, transcript: 'plane' });
    const { user } = await setup({ micCheck: true });
    await user.click(await screen.findByRole('button', { name: /read it to me/i }));
    await screen.findByText('I heard plane!');
    expect(support).not.toHaveBeenCalled();
  });
  it('heard: praise clip, "I heard plane!", counts noted, listens in the household language', async () => {
    listen.mockResolvedValue({ heard: true, transcript: 'plane' });
    const { user, audio, store } = await setup({ micCheck: true });
    await user.click(await screen.findByRole('button', { name: /read it to me/i }));
    expect(await screen.findByText('I heard plane!')).toBeInTheDocument();
    expect(listen).toHaveBeenCalledWith('plane', 'en-US');
    expect(audio.played.at(-1)).toMatch(/^praise\.[1-8]$/);
    await waitFor(() => expect(store.getState().progress?.spoken?.['plane']).toMatchObject({ tries: 1, heard: 1 }));
  });
  it('not heard: "Good try! Listen:" then the word clip; still counted, never scored', async () => {
    listen.mockResolvedValue({ heard: false, transcript: 'plan' });
    const { user, audio, store } = await setup({ micCheck: true });
    await user.click(await screen.findByRole('button', { name: /read it to me/i }));
    expect(await screen.findByText('Good try! Listen:')).toBeInTheDocument();
    expect(audio.played.at(-1)).toBe('word.plane');
    await waitFor(() => expect(store.getState().progress?.spoken?.['plane']).toMatchObject({ tries: 1, heard: 0 }));
    expect(screen.queryByText(/wrong|fail|score/i)).toBeNull();
  });
  it('shows a listening state, and plays no audio while the microphone is open', async () => {
    let finish: (r: rec.Heard) => void = () => {};
    listen.mockReturnValue(new Promise((r) => { finish = r; }));
    const { user, audio } = await setup({ micCheck: true });
    await user.click(await screen.findByRole('button', { name: /read it to me/i }));
    const btn = screen.getByRole('button', { name: /listening/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveClass('mic__btn--on');
    expect(audio.played).toEqual([]);
    await act(async () => finish({ heard: true, transcript: 'plane' }));
  });
  it('an error (not available on this device now) hides the button quietly: no feedback, nothing counted', async () => {
    listen.mockResolvedValue({ error: 'language-not-supported' });
    const { user, audio, store } = await setup({ micCheck: true });
    await user.click(await screen.findByRole('button', { name: /read it to me/i }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /read it to me|listening/i })).toBeNull());
    expect(audio.played).toEqual([]);
    expect(store.getState().progress?.spoken).toBeUndefined();
  });
  it('Basic children get the icon and the spoken label key', async () => {
    const { user, audio } = await setup({ micCheck: true, level: 'basic' });
    const btn = await screen.findByRole('button', { name: /read it to me/i });
    expect(btn).toHaveTextContent('🎤');
    act(() => btn.focus());
    expect(audio.played).toContain('instruction.say-it');
    void user;
  });
});

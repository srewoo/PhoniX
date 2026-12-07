import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import { emptyProgress } from '@phonix/core';
import { renderApp } from '../test/harness';
import { StorybookReader } from './StorybookReader';
import * as rec from '../speech/onDeviceRecognition';

vi.mock('../speech/onDeviceRecognition', async (orig) => ({
  ...(await orig<typeof import('../speech/onDeviceRecognition')>()),
  micCheckSupport: vi.fn(),
  globalCtor: vi.fn(),
  listenForWord: vi.fn(),
}));
const listen = vi.mocked(rec.listenForWord);

beforeEach(() => {
  vi.mocked(rec.micCheckSupport).mockReset().mockResolvedValue('available');
  vi.mocked(rec.globalCtor).mockReset().mockReturnValue({} as unknown as rec.RecognizerCtor);
  listen.mockReset().mockResolvedValue({ heard: true, transcript: 'x' });
});

const seed = (micCheck: boolean) => (repo: import('@phonix/core').ProgressRepo) =>
  repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'intermediate', createdAt: '2026-11-01', micCheck });

describe('mic check on the challenge word', () => {
  async function reward(micCheck: boolean) {
    const app = await renderApp(undefined, { seed: seed(micCheck) });
    await app.user.click(await screen.findByRole('button', { name: /ava/i }));
    act(() => app.store.setState({
      lastResult: { unitId: 'w4-u01', progress: emptyProgress('a'), stars: 3, newSticker: false, newOwlItems: [], newBadges: [], challenge: 'plane' },
      screen: { name: 'reward' },
    }));
    await app.user.click(await screen.findByRole('button', { name: /try the challenge word/i }));
    return app;
  }
  it('is offered on the card when the grown-up turned it on, and listens for the challenge word', async () => {
    const { user } = await reward(true);
    await user.click(await screen.findByRole('button', { name: /read it to me/i }));
    expect(listen).toHaveBeenCalledWith('plane', 'en-US');
    expect(await screen.findByText('I heard plane!')).toBeInTheDocument();
  });
  it('is not shown when it is off', async () => {
    await reward(false);
    await act(async () => {});
    expect(screen.queryByRole('button', { name: /read it to me/i })).toBeNull();
  });
});

describe('mic check in the storybook', () => {
  async function story(micCheck: boolean) {
    const app = await renderApp(<StorybookReader worldId={1} />, { seed: seed(micCheck) });
    await act(async () => { await app.store.getState().init(); await app.store.getState().selectProfile('a'); });
    return app;
  }
  it('appears only after a story word is tapped, for that word, and hides when the page turns', async () => {
    const { user } = await story(true);
    await act(async () => {});
    expect(screen.queryByRole('button', { name: /read it to me/i })).toBeNull();
    const first = document.querySelector<HTMLButtonElement>('.story__word');
    expect(first).not.toBeNull();
    const word = (first?.getAttribute('aria-label') ?? '').toLowerCase();
    await user.click(first as HTMLButtonElement);
    await user.click(await screen.findByRole('button', { name: /read it to me/i }));
    expect(listen).toHaveBeenCalledWith(word, 'en-US');
    await user.click(screen.getByRole('button', { name: /next page/i }));
    expect(screen.queryByRole('button', { name: /read it to me/i })).toBeNull();
  });
  it('never appears when it is off', async () => {
    const { user } = await story(false);
    await user.click(document.querySelector('.story__word') as HTMLButtonElement);
    await act(async () => {});
    expect(screen.queryByRole('button', { name: /read it to me/i })).toBeNull();
  });
});

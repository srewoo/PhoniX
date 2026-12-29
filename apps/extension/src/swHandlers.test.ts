import { describe, expect, it, vi } from 'vitest';
import type { ChromeLike } from './openOrFocusApp';
import { onActionClicked, onInstalled, onOmniboxEntered } from './swHandlers';

function fake() {
  const create = vi.fn(async () => ({}));
  const api: ChromeLike = { runtime: { getURL: (p) => `chrome-extension://abc/${p}`, getContexts: async () => [] },
    tabs: { create, update: vi.fn(async () => ({})) }, windows: { update: vi.fn(async () => ({})) } };
  return { api, create };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('service worker handlers', () => {
  it('opens a tab on install', async () => {
    const { api, create } = fake();
    onInstalled(api, { reason: 'install' });
    await flush();
    expect(create).toHaveBeenCalledOnce();
  });
  it('does nothing on update', async () => {
    const { api, create } = fake();
    onInstalled(api, { reason: 'update' });
    await flush();
    expect(create).not.toHaveBeenCalled();
  });
  it('opens a tab on toolbar click and logs failures', async () => {
    const { api, create } = fake();
    onActionClicked(api);
    await flush();
    expect(create).toHaveBeenCalledOnce();
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    create.mockRejectedValueOnce(new Error('x'));
    onActionClicked(api);
    await flush();
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });
  it.each([['Ship ', '#word=ship'], ["don't", "#word=don't"], ['two words', ''], ['<b>x', ''], ['', '']])('address bar text %j opens app.html%s', async (typed, hash) => {
    const { api, create } = fake();
    onOmniboxEntered(api, typed);
    await flush();
    expect(create).toHaveBeenCalledWith({ url: `chrome-extension://abc/app.html${hash}` });
  });
});

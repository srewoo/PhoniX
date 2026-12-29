import { describe, expect, it, vi } from 'vitest';
import { openOrFocusApp, type ChromeLike } from './openOrFocusApp';

const URL_ = 'chrome-extension://abc/app.html';
function fake(getContexts?: ChromeLike['runtime']['getContexts']) {
  const tabs = { create: vi.fn(async () => ({})), update: vi.fn(async () => ({})) };
  const windows = { update: vi.fn(async () => ({})) };
  const api: ChromeLike = { runtime: { getURL: (p) => `chrome-extension://abc/${p}`, ...(getContexts ? { getContexts } : {}) }, tabs, windows };
  return { api, tabs, windows };
}

describe('openOrFocusApp', () => {
  it('focuses an existing tab', async () => {
    const getContexts = vi.fn(async () => [{ tabId: 7, windowId: 3 }]);
    const { api, tabs, windows } = fake(getContexts);
    await openOrFocusApp(api);
    expect(getContexts).toHaveBeenCalledWith({ contextTypes: ['TAB'], documentUrls: [URL_] });
    expect(tabs.update).toHaveBeenCalledWith(7, { active: true });
    expect(windows.update).toHaveBeenCalledWith(3, { focused: true });
    expect(tabs.create).not.toHaveBeenCalled();
  });
  it('creates a tab when none is open', async () => {
    const { api, tabs, windows } = fake(async () => []);
    await openOrFocusApp(api);
    expect(tabs.create).toHaveBeenCalledWith({ url: URL_ });
    expect(tabs.update).not.toHaveBeenCalled();
    expect(windows.update).not.toHaveBeenCalled();
  });
  it('creates a tab when getContexts throws', async () => {
    const { api, tabs } = fake(async () => { throw new Error('nope'); });
    await openOrFocusApp(api);
    expect(tabs.create).toHaveBeenCalledWith({ url: URL_ });
  });
  it('creates a tab when tabs.update rejects', async () => {
    const { api, tabs } = fake(async () => [{ tabId: 7, windowId: 3 }]);
    tabs.update.mockRejectedValueOnce(new Error('no tab'));
    await openOrFocusApp(api);
    expect(tabs.create).toHaveBeenCalledWith({ url: URL_ });
  });
  it('creates a tab when windows.update rejects', async () => {
    const { api, tabs, windows } = fake(async () => [{ tabId: 7, windowId: 3 }]);
    windows.update.mockRejectedValueOnce(new Error('no window'));
    await openOrFocusApp(api);
    expect(tabs.create).toHaveBeenCalledWith({ url: URL_ });
  });
  it('creates a tab when getContexts is unavailable', async () => {
    const { api, tabs } = fake();
    await openOrFocusApp(api);
    expect(tabs.create).toHaveBeenCalledWith({ url: URL_ });
  });
  it('sends an open tab to the word without opening another', async () => {
    const { api, tabs } = fake(async () => [{ tabId: 7, windowId: 3 }]);
    await openOrFocusApp(api, '#word=ship');
    expect(tabs.update).toHaveBeenCalledWith(7, { active: true, url: `${URL_}#word=ship` });
    expect(tabs.create).not.toHaveBeenCalled();
  });
});

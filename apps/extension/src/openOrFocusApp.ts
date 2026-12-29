/** Minimal slice of the chrome.* API used here, so it can be faked in tests. All of it works with zero permissions. */
export interface ChromeLike {
  readonly runtime: {
    getURL(path: string): string;
    getContexts?(filter: { contextTypes: string[]; documentUrls: string[] }): Promise<ReadonlyArray<{ tabId: number; windowId: number }>>;
  };
  readonly tabs: {
    create(props: { url: string }): Promise<unknown>;
    update(tabId: number, props: { active: boolean; url?: string }): Promise<unknown>;
  };
  readonly windows: { update(windowId: number, props: { focused: boolean }): Promise<unknown> };
}

async function findAppTab(api: ChromeLike, appUrl: string): Promise<{ tabId: number; windowId: number } | undefined> {
  if (typeof api.runtime.getContexts !== 'function') return undefined;
  try {
    const contexts = await api.runtime.getContexts({ contextTypes: ['TAB'], documentUrls: [appUrl] });
    return contexts.find((c) => c.tabId >= 0);
  } catch {
    // getContexts missing or failing (older Chrome): fall back to opening a new tab.
    return undefined;
  }
}

/** Focus an already-open PhoniX tab, or open a new one. `hash` ("#word=ship") opens a word; the open app reads it without reloading. */
export async function openOrFocusApp(api: ChromeLike, hash = ''): Promise<void> {
  const appUrl = api.runtime.getURL('app.html');
  const existing = await findAppTab(api, appUrl);
  if (existing) {
    try {
      await api.tabs.update(existing.tabId, { active: true, ...(hash ? { url: appUrl + hash } : {}) });
      await api.windows.update(existing.windowId, { focused: true });
      return;
    } catch {
      // The tab or window vanished between lookup and focus: open a fresh tab instead.
    }
  }
  await api.tabs.create({ url: appUrl + hash });
}

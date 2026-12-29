import { useEffect } from 'react';
import type { StoreApi } from 'zustand/vanilla';
import type { AppState } from './appStore';
import { wordFromHash } from './wordLink';

/**
 * Opens "Sound out a word" for a link such as app.html#word=ship (the extension's address bar look-up), at start-up or while the app
 * is open. A lesson in progress is left the usual way, so it can be resumed.
 */
export function useWordLink(store: StoreApi<AppState>): void {
  useEffect(() => {
    const open = () => {
      const word = wordFromHash(window.location.hash);
      const { screen, leaveLesson, go } = store.getState();
      if (word === null || screen.name === 'loading') return;
      // Cleared, so looking up the same word again is a new link and going back does not reopen it.
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      if (screen.name === 'lesson' || screen.name === 'lesson-loading') leaveLesson();
      go({ name: 'word', word });
    };
    open();
    window.addEventListener('hashchange', open);
    const unsubscribe = store.subscribe((s, before) => { if (before.screen.name === 'loading' && s.screen.name !== 'loading') open(); });
    return () => { window.removeEventListener('hashchange', open); unsubscribe(); };
  }, [store]);
}

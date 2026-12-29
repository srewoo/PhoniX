import type { StoreApi } from 'zustand/vanilla';
import type { Diagnostics } from '@phonix/core';
import type { AppState } from '../state/appStore';

type Persistable = Pick<StorageManager, 'persist' | 'persisted'>;

/**
 * Asks the browser not to clear this site's data when the disk is short. Asked only once there is an explorer to protect (some
 * browsers show a question). A "no" is recorded, not hidden: the backup reminder is the fallback.
 */
export function keepStorage(store: StoreApi<AppState>, diagnostics: Diagnostics, storage: Partial<Persistable> | undefined = globalThis.navigator?.storage): void {
  const { persist, persisted } = storage ?? {};
  if (!persist || !persisted) return;
  const ask = async (): Promise<void> => {
    try {
      if (await persisted.call(storage)) return;
      if (!(await persist.call(storage))) await diagnostics.record('storage-not-persistent', 'the browser may clear progress if the disk is full');
    } catch (error) {
      console.error('PhoniX could not ask to keep its storage', error);
    }
  };
  const unsubscribe = store.subscribe((s) => {
    if (s.profiles.length === 0) return;
    unsubscribe();
    void ask();
  });
}

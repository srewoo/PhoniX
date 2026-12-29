import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { StoreApi } from 'zustand/vanilla';
import { defaultHousehold, systemClock } from '@phonix/core';
import { MANIFEST } from '@phonix/audio';
import { App } from './App';
import { AudioEngine } from './audio/AudioEngine';
import { createAppStore, type AppState } from './state/appStore';
import { AppProvider } from './state/AppProvider';
import { newId } from './ids';
import { speakWord } from './speech';
import type { SaveFile } from './state/deps';
import { openPersistence } from './storage/persistence';
import { keepStorage } from './storage/keepStorage';

export async function bootstrap(root: HTMLElement, opts: { readonly baseUrl: string; readonly top?: ReactNode; readonly extra?: ReactNode; readonly saveFile?: SaveFile }): Promise<{ store: StoreApi<AppState> }> {
  const { repo, diagnostics, persistent, onLost } = await openPersistence(systemClock);
  const audio = new AudioEngine({ manifest: MANIFEST, accent: defaultHousehold().accent, baseUrl: opts.baseUrl, diagnostics,
    speak: (text) => speakWord(text, store.getState().household.accent) });
  const deps = { repo, diagnostics, audio, clock: systemClock, persistent, newId, saveFile: opts.saveFile };
  const store: StoreApi<AppState> = createAppStore(deps);
  onLost((error) => { void store.getState().storageLost(error); });
  if (persistent) keepStorage(store, diagnostics);
  createRoot(root).render(<AppProvider deps={deps} store={store}>{opts.top}<App />{opts.extra}</AppProvider>);
  return { store };
}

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
import { openPersistence } from './storage/persistence';

export async function bootstrap(root: HTMLElement, opts: { readonly baseUrl: string; readonly top?: ReactNode; readonly extra?: ReactNode }): Promise<{ store: StoreApi<AppState> }> {
  const { repo, diagnostics, persistent, onLost } = await openPersistence(systemClock);
  let store: StoreApi<AppState> | undefined;
  const audio = new AudioEngine({ manifest: MANIFEST, accent: defaultHousehold().accent, baseUrl: opts.baseUrl, diagnostics,
    speak: (text) => speakWord(text, store?.getState().household.accent ?? 'us') });
  const deps = { repo, diagnostics, audio, clock: systemClock, persistent, newId };
  store = createAppStore(deps);
  onLost((error) => { void store?.getState().storageLost(error); });
  createRoot(root).render(<AppProvider deps={deps} store={store}>{opts.top}<App />{opts.extra}</AppProvider>);
  return { store };
}

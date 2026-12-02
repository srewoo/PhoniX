import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useStore, type StoreApi } from 'zustand';
import type { AppState } from './appStore';
import type { AppDeps } from './deps';
import { guided } from './guideBus';

const StoreContext = createContext<StoreApi<AppState> | null>(null);
const DepsContext = createContext<AppDeps | null>(null);

export function AppProvider({ deps, store, children }: { deps: AppDeps; store: StoreApi<AppState>; children: ReactNode }) {
  // Components get the audio with the owl guide listening in; the store keeps the plain one.
  const seen = useMemo<AppDeps>(() => ({ ...deps, audio: guided(deps.audio) }), [deps]);
  return (
    <DepsContext.Provider value={seen}>
      <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
    </DepsContext.Provider>
  );
}

export function useApp<T>(selector: (s: AppState) => T): T {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useApp must be used inside AppProvider');
  return useStore(store, selector);
}

export function useDeps(): AppDeps {
  const deps = useContext(DepsContext);
  if (!deps) throw new Error('useDeps must be used inside AppProvider');
  return deps;
}

export function useStoreApi(): StoreApi<AppState> {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStoreApi must be used inside AppProvider');
  return store;
}

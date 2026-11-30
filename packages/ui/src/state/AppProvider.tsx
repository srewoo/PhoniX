import { createContext, useContext, type ReactNode } from 'react';
import { useStore, type StoreApi } from 'zustand';
import type { AppState } from './appStore';
import type { AppDeps } from './deps';

const StoreContext = createContext<StoreApi<AppState> | null>(null);
const DepsContext = createContext<AppDeps | null>(null);

export function AppProvider({ deps, store, children }: { deps: AppDeps; store: StoreApi<AppState>; children: ReactNode }) {
  return (
    <DepsContext.Provider value={deps}>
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

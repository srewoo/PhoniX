import type { StoreApi } from 'zustand/vanilla';
import type { MemoryBoard } from '@phonix/core';
import type { AppState } from './appStore';
import { safeRecord } from './safeRecord';
import type { AppDeps } from './deps';

export interface MemoryActions {
  /** Records today as played the moment a board is dealt, and keeps the board so a return visit gets the same one. */
  startMemory(board: { readonly players: MemoryBoard['players']; readonly cards: readonly MemoryBoard['cards'][number][] }): Promise<void>;
  finishMemory(): Promise<void>;
}

type Set = StoreApi<AppState>['setState'];
type Get = StoreApi<AppState>['getState'];

export function memorySlice(deps: AppDeps, set: Set, get: Get): MemoryActions {
  const { repo, clock } = deps;
  return {
    async startMemory({ players, cards }) {
      const profile = get().profile;
      if (!profile) return;
      const memory: MemoryBoard = { day: clock.today(), players, cards: [...cards], finished: false };
      set({ memory });
      try {
        await repo.saveMemoryBoard(profile.id, memory);
        const progress = await repo.updateProgress(profile.id, (p) => ({ ...p, memoryPlayedOn: memory.day }));
        set({ progress });
      } catch (e) {
        await safeRecord(deps, 'start-memory-failed', e);
        const progress = get().progress;
        if (progress) set({ progress: { ...progress, memoryPlayedOn: memory.day } });
      }
    },
    async finishMemory() {
      const { profile, memory } = get();
      if (!profile || !memory || memory.finished) return;
      const done = { ...memory, finished: true };
      set({ memory: done });
      try {
        await repo.saveMemoryBoard(profile.id, done);
      } catch (e) {
        await safeRecord(deps, 'finish-memory-failed', e);
      }
    },
  };
}

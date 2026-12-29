import { describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import { createDiagnostics, fixedClock, MemoryKv } from '@phonix/core';
import type { AppState } from '../state/appStore';
import { keepStorage } from './keepStorage';

const setup = (granted: boolean, already = false) => {
  const store = createStore<AppState>()(() => ({ profiles: [] }) as unknown as AppState);
  const diagnostics = createDiagnostics(new MemoryKv(), fixedClock('2026-11-30', 1));
  const storage = { persist: vi.fn(async () => granted), persisted: vi.fn(async () => already) };
  keepStorage(store, diagnostics, storage);
  const addExplorer = async () => { store.setState({ profiles: [{ id: 'a' }] } as never); await new Promise((r) => setTimeout(r, 0)); };
  return { storage, diagnostics, addExplorer };
};

describe('keepStorage', () => {
  it('asks once, and only when there is an explorer to protect', async () => {
    const { storage, addExplorer, diagnostics } = setup(true);
    expect(storage.persist).not.toHaveBeenCalled();
    await addExplorer();
    await addExplorer();
    expect(storage.persist).toHaveBeenCalledTimes(1);
    expect(await diagnostics.list()).toEqual([]);
  });
  it('does not ask again when storage is already kept', async () => {
    const { storage, addExplorer } = setup(true, true);
    await addExplorer();
    expect(storage.persist).not.toHaveBeenCalled();
  });
  it('records a refusal', async () => {
    const { diagnostics, addExplorer } = setup(false);
    await addExplorer();
    expect((await diagnostics.list()).map((e) => e.kind)).toEqual(['storage-not-persistent']);
  });
  it('does nothing in a browser without the API', () => {
    expect(() => keepStorage(createStore<AppState>()(() => ({}) as AppState), createDiagnostics(new MemoryKv(), fixedClock('2026-11-30', 1)), {})).not.toThrow();
  });
});

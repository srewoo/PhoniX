import { describe, expect, it, vi } from 'vitest';
import { createDiagnostics, defaultHousehold, fixedClock, MemoryKv, ProgressRepo } from '@phonix/core';
import { FakeAudio } from '../audio/fakes';
import { createAppStore, type Screen } from './appStore';

function setup() {
  const kv = new MemoryKv();
  const clock = fixedClock('2026-11-30', 1000);
  const diagnostics = createDiagnostics(kv, clock);
  let n = 0;
  const deps = { repo: new ProgressRepo(kv, diagnostics), diagnostics, audio: new FakeAudio(), clock, persistent: true, newId: () => `p${++n}` };
  return { store: createAppStore(deps), deps };
}

describe('appStore', () => {
  it('routes to onboarding on first launch', async () => {
    const { store } = setup();
    await store.getState().init();
    expect(store.getState().screen.name).toBe('onboarding');
  });
  it('creates a profile and lands on the map', async () => {
    const { store, deps } = setup();
    await store.getState().init();
    await store.getState().createProfile({ name: 'Ava', owlColour: 'mint', level: 'basic' });
    expect(store.getState().screen.name).toBe('map');
    expect(store.getState().profile?.id).toBe('p1');
    expect(await deps.repo.profiles()).toHaveLength(1);
  });
  it('routes to the profile picker when profiles exist', async () => {
    const { store, deps } = setup();
    await deps.repo.saveProfile({ id: 'x', name: 'Leo', owlColour: 'peach', level: 'advanced', createdAt: '2026-11-01' });
    await store.getState().init();
    expect(store.getState().screen.name).toBe('profiles');
  });
  it('persists household changes and applies the accent to audio', async () => {
    const { store, deps } = setup();
    await store.getState().init();
    await store.getState().updateHousehold({ accent: 'uk' });
    expect((await deps.repo.household()).accent).toBe('uk');
    expect(deps.audio.accent).toBe('uk');
    expect(deps.audio.volumes).toEqual({ music: store.getState().household.musicVolume, sfx: store.getState().household.sfxVolume });
  });
  it('init applies the stored accent and volumes to audio', async () => {
    const { store, deps } = setup();
    await deps.repo.saveHousehold({ ...defaultHousehold(), accent: 'uk', musicVolume: 0.2, sfxVolume: 0.3 });
    await store.getState().init();
    expect(deps.audio.accent).toBe('uk');
    expect(deps.audio.volumes).toEqual({ music: 0.2, sfx: 0.3 });
  });
  it('deleting the active profile stops music and routes away', async () => {
    const { store, deps } = setup();
    await store.getState().init();
    await store.getState().createProfile({ name: 'A', owlColour: 'mint', level: 'basic' });
    await store.getState().createProfile({ name: 'B', owlColour: 'peach', level: 'basic' });
    deps.audio.startMusic(1);
    await store.getState().deleteProfile('p2');
    expect(deps.audio.musicWorld).toBeNull();
    expect(store.getState().profile).toBeNull();
    expect(store.getState().screen.name).toBe('profiles');
    await store.getState().selectProfile('p1');
    await store.getState().deleteProfile('p1');
    expect(store.getState().screen.name).toBe('onboarding');
  });
  it('init failure records a diagnostic and shows the failed screen', async () => {
    const { store, deps } = setup();
    vi.spyOn(deps.repo, 'household').mockRejectedValue(new Error('boom'));
    await store.getState().init();
    expect(store.getState().screen.name).toBe('failed');
  });
  it('createProfile failure stays on the current screen', async () => {
    const { store, deps } = setup();
    await store.getState().init();
    vi.spyOn(deps.repo, 'saveProfile').mockRejectedValue(new Error('disk'));
    await store.getState().createProfile({ name: 'A', owlColour: 'mint', level: 'basic' });
    expect(store.getState().screen.name).toBe('onboarding');
  });
  it('extendSession restarts the session clock', async () => {
    const { store } = setup();
    await store.getState().init();
    store.setState({ sessionStartedAt: 0 });
    store.getState().extendSession();
    expect(store.getState().sessionStartedAt).toBe(1000);
  });
  it('deleteAllData clears storage and returns to onboarding', async () => {
    const { store, deps } = setup();
    await store.getState().init();
    await store.getState().createProfile({ name: '', owlColour: 'butter', level: 'basic' });
    await store.getState().deleteAllData();
    expect(await deps.repo.profiles()).toEqual([]);
    expect(store.getState().screen.name).toBe('onboarding');
  });
  it('startMemory records today when the board is dealt and keeps the board', async () => {
    const { store, deps } = setup();
    await store.getState().init();
    await store.getState().createProfile({ name: 'A', owlColour: 'mint', level: 'basic' });
    const cards = [{ id: 0, pair: 0, face: 'word' as const, label: 'cat', word: 'cat' }];
    await store.getState().startMemory({ players: 1, cards });
    expect(store.getState().progress?.memoryPlayedOn).toBe('2026-11-30');
    expect((await deps.repo.progress('p1')).memoryPlayedOn).toBe('2026-11-30');
    expect(await deps.repo.memoryBoard('p1')).toMatchObject({ day: '2026-11-30', cards, finished: false });
    await store.getState().finishMemory();
    expect(await deps.repo.memoryBoard('p1')).toMatchObject({ finished: true });
  });
  it('startMemory keeps the day in memory when the save fails', async () => {
    const { store, deps } = setup();
    await store.getState().init();
    await store.getState().createProfile({ name: 'A', owlColour: 'mint', level: 'basic' });
    vi.spyOn(deps.repo, 'updateProgress').mockRejectedValue(new Error('disk'));
    await expect(store.getState().startMemory({ players: 1, cards: [] })).resolves.toBeUndefined();
    expect(store.getState().progress?.memoryPlayedOn).toBe('2026-11-30');
  });
  it('back() walks up to the profile picker, then asks to exit', async () => {
    const { store } = setup();
    await store.getState().init();
    await store.getState().createProfile({ name: '', owlColour: 'mint', level: 'basic' });
    store.getState().go({ name: 'wardrobe' });
    expect(store.getState().back()).toBe('handled');
    expect(store.getState().screen.name).toBe('garden');
    store.getState().back();
    expect(store.getState().screen.name).toBe('map');
    store.getState().back();
    expect(store.getState().screen.name).toBe('profiles');
    expect(store.getState().back()).toBe('exit');
  });
  it('back() leaves a lesson for the map', async () => {
    const { store } = setup();
    await store.getState().init();
    await store.getState().createProfile({ name: '', owlColour: 'mint', level: 'basic' });
    store.getState().go({ name: 'lesson' });
    expect(store.getState().back()).toBe('handled');
    expect(store.getState().lesson).toBeNull();
    expect(store.getState().screen.name).toBe('map');
  });
  it('back() maps every other screen to its parent', async () => {
    const { store } = setup();
    await store.getState().init();
    await store.getState().createProfile({ name: '', owlColour: 'mint', level: 'basic' });
    const cases: Array<[Screen, string]> = [
      [{ name: 'reward' }, 'map'], [{ name: 'garden' }, 'map'], [{ name: 'stickers' }, 'map'], [{ name: 'memory' }, 'map'],
      [{ name: 'rest' }, 'map'], [{ name: 'story', worldId: 1 }, 'stickers'], [{ name: 'parent' }, 'profiles'],
      [{ name: 'placement' }, 'onboarding'],
    ];
    for (const [from, to] of cases) {
      store.getState().go(from);
      expect(store.getState().back()).toBe('handled');
      expect(store.getState().screen.name).toBe(to);
    }
    for (const name of ['onboarding', 'loading', 'failed'] as const) {
      store.getState().go({ name });
      expect(store.getState().back()).toBe('exit');
    }
  });
});

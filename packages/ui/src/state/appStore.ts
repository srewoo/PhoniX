import { createStore, type StoreApi } from 'zustand/vanilla';
import {
  clearPractise, defaultHousehold, notePractise, noteSpoken, themeOf, parseMemoryBoard, type ApplyResult, type Household, type LessonState, type Level, type MemoryBoard,
  type Profile, type ProfileProgress,
} from '@phonix/core';
import type { AppDeps } from './deps';
import { lessonSlice, type LessonActions } from './lessonSlice';
import { memorySlice, type MemoryActions } from './memorySlice';
import { safeRecord } from './safeRecord';

export type Screen =
  | { name: 'loading' } | { name: 'lesson-loading' } | { name: 'failed' } | { name: 'onboarding' } | { name: 'profiles' } | { name: 'map' } | { name: 'lesson' }
  | { name: 'reward' } | { name: 'garden' } | { name: 'wardrobe' } | { name: 'stickers' }
  | { name: 'story'; worldId: number } | { name: 'parent' } | { name: 'rest' } | { name: 'placement' } | { name: 'memory' };

export interface CoreState {
  screen: Screen;
  household: Household;
  profiles: Profile[];
  profile: Profile | null;
  progress: ProfileProgress | null;
  sessionStartedAt: number;
  persistent: boolean;
  storageNoticeDismissed: boolean;
  memory: MemoryBoard | null;
  suggestedLevel: Level | null;
  /** The first-run welcome pages were seen or skipped this session (so the sound check does not bring them back). */
  welcomeSeen: boolean;
  lesson: LessonState | null;
  /** `challenge`: the stretch word offered after a full lesson (absent after a check-only redo). */
  lastResult: (ApplyResult & { unitId: string; challenge?: string }) | null;
  go(screen: Screen): void;
  setSuggestedLevel(level: Level | null): void;
  seeWelcome(): void;
  init(): Promise<void>;
  createProfile(input: { name: string; owlColour: Profile['owlColour']; level: Level }): Promise<void>;
  selectProfile(id: string): Promise<void>;
  switchProfile(): void;
  extendSession(): void;
  setLevel(level: Level): Promise<void>;
  updateHousehold(patch: Partial<Household>): Promise<void>;
  equip(itemIds: string[]): Promise<void>;
  /** Grown-up settings for one explorer (short lessons, "I sit with my child"). */
  updateProfile(id: string, patch: Partial<Pick<Profile, 'shortLessons' | 'grownUpListening' | 'listeningFirst' | 'theme' | 'micCheck'>>): Promise<void>;
  /** The on-device microphone check finished one try at `word` (`heard`: the recogniser heard the word). Counts only. */
  noteSpoken(word: string, heard: boolean): void;
  /** Every explorer, their progress and the settings, as a JSON backup string for a grown-up to save. */
  exportData(): Promise<string>;
  /** Replaces all data on this device with a backup made by `exportData`. Throws (and changes nothing) if it is not valid. */
  importData(json: string): Promise<void>;
  /** "Skip to letters": World 1 opens for the current explorer without finishing Listening Land. */
  skipToLetters(): Promise<void>;
  /** A grown-up tapped "Try again" on a sound: remember it for the "Sounds to practise" list. Never scored. */
  noteTryAgain(graphemeId: string): void;
  /** Empties an explorer's "Sounds to practise" list. */
  clearPractise(id: string): Promise<void>;
  deleteProfile(id: string): Promise<void>;
  deleteAllData(): Promise<void>;
  /** Storage stopped working: keep playing in memory and show the grown-up notice (spec section 12). */
  storageLost(error: unknown): Promise<void>;
  dismissStorageNotice(): void;
  back(): 'handled' | 'exit';
}

/** Level and theme drive the CSS (`html[data-level]`, `html[data-theme]`). */
function applyLook(profile: Profile): void {
  document.documentElement.dataset.level = profile.level;
  document.documentElement.dataset.theme = themeOf(profile);
}

export type AppState = CoreState & LessonActions & MemoryActions;

type Set = StoreApi<AppState>['setState'];
type Get = StoreApi<AppState>['getState'];

export function coreSlice(deps: AppDeps, set: Set, get: Get): CoreState {
  const { repo, audio, clock } = deps;
  return {
    screen: { name: 'loading' }, household: defaultHousehold(), profiles: [], profile: null, progress: null,
    sessionStartedAt: clock.now(), persistent: deps.persistent, storageNoticeDismissed: false, memory: null,
    suggestedLevel: null, welcomeSeen: false, lesson: null, lastResult: null,
    go: (screen) => set({ screen }),
    setSuggestedLevel: (level) => set({ suggestedLevel: level }),
    seeWelcome: () => set({ welcomeSeen: true }),
    async init() {
      try {
        const [household, profiles] = await Promise.all([repo.household(), repo.profiles()]);
        audio.setAccent(household.accent);
      audio.setLanguage?.(household.language ?? 'en');
        audio.setVolumes({ music: household.musicVolume, sfx: household.sfxVolume });
        set({ household, profiles, screen: { name: profiles.length ? 'profiles' : 'onboarding' } });
      } catch (e) {
        await safeRecord(deps, 'startup-failed', e);
        set({ screen: { name: 'failed' } });
      }
    },
    async createProfile({ name, owlColour, level }) {
      try {
        // A new Basic explorer starts in Listening Land (World 1 waits until it is done or skipped).
        const profile: Profile = { id: deps.newId(), name: name.trim().slice(0, 20), owlColour, level, createdAt: clock.today(), ...(level === 'basic' ? { listeningFirst: true } : {}) };
        await repo.saveProfile(profile);
        set({ profiles: await repo.profiles() });
        await get().selectProfile(profile.id);
        set({ suggestedLevel: null });
      } catch (e) {
        await safeRecord(deps, 'create-profile-failed', e);
      }
    },
    async selectProfile(id) {
      const profile = get().profiles.find((p) => p.id === id) ?? null;
      if (!profile) return;
      try {
        const [progress, memory] = await Promise.all([repo.progress(id), repo.memoryBoard(id)]);
        applyLook(profile);
        set({ profile, progress, memory: parseMemoryBoard(memory), screen: { name: 'map' } });
      } catch (e) {
        await safeRecord(deps, 'select-profile-failed', e);
      }
    },
    switchProfile: () => { audio.stopMusic(); set({ profile: null, progress: null, memory: null, lesson: null, screen: { name: 'profiles' } }); },
    back() {
      const s = get();
      switch (s.screen.name) {
        case 'profiles': case 'onboarding': case 'loading': case 'failed': return 'exit';
        case 'lesson': case 'lesson-loading': s.leaveLesson(); return 'handled';
        case 'wardrobe': set({ screen: { name: 'garden' } }); return 'handled';
        case 'story': set({ screen: { name: 'stickers' } }); return 'handled';
        case 'placement': set({ screen: { name: 'onboarding' } }); return 'handled';
        case 'parent': set({ screen: { name: 'profiles' } }); return 'handled';
        case 'map': s.switchProfile(); return 'handled';
        case 'reward': case 'garden': case 'stickers': case 'memory': case 'rest': set({ screen: { name: 'map' } }); return 'handled';
      }
    },
    extendSession: () => set({ sessionStartedAt: clock.now() }),
    async setLevel(level) {
      const profile = get().profile;
      if (!profile) return;
      const next = { ...profile, level };
      await repo.saveProfile(next);
      applyLook(next);
      set({ profile: next, profiles: await repo.profiles() });
    },
    async updateHousehold(patch) {
      const household = { ...get().household, ...patch };
      await repo.saveHousehold(household);
      audio.setAccent(household.accent);
      audio.setLanguage?.(household.language ?? 'en');
      audio.setVolumes({ music: household.musicVolume, sfx: household.sfxVolume });
      set({ household });
    },
    async equip(itemIds) {
      const profile = get().profile;
      if (!profile) return;
      const next = await repo.updateProgress(profile.id, (p) => ({ ...p, equipped: itemIds.filter((id) => p.owlItems.includes(id)) }));
      set({ progress: next });
    },
    async updateProfile(id, patch) {
      const current = get().profiles.find((p) => p.id === id);
      if (!current) return;
      const next = { ...current, ...patch };
      await repo.saveProfile(next);
      const profiles = await repo.profiles();
      const isCurrent = get().profile?.id === id;
      if (isCurrent) applyLook(next);
      set(isCurrent ? { profiles, profile: next } : { profiles });
    },
    noteSpoken(word, heard) {
      const id = get().profile?.id;
      if (!id) return;
      repo.updateProgress(id, (p) => noteSpoken(p, word, heard, clock.now()))
        .then((progress) => { if (get().profile?.id === id) set({ progress }); })
        .catch((e: unknown) => { void safeRecord(deps, 'spoken-save-failed', e); });
    },
    exportData: () => repo.exportAll(),
    async importData(json) {
      await repo.importAll(json);
      audio.stopMusic();
      const [household, profiles] = await Promise.all([repo.household(), repo.profiles()]);
      audio.setAccent(household.accent);
      audio.setLanguage?.(household.language ?? 'en');
      audio.setVolumes({ music: household.musicVolume, sfx: household.sfxVolume });
      set({ household, profiles, profile: null, progress: null, memory: null, lesson: null, screen: { name: profiles.length ? 'profiles' : 'onboarding' } });
    },
    async skipToLetters() {
      const id = get().profile?.id;
      if (id) await get().updateProfile(id, { listeningFirst: false });
    },
    noteTryAgain(graphemeId) {
      const id = get().profile?.id;
      if (!id) return;
      repo.updateProgress(id, (p) => notePractise(p, graphemeId, clock.now()))
        .then((progress) => { if (get().profile?.id === id) set({ progress }); })
        .catch((e: unknown) => { void safeRecord(deps, 'practise-save-failed', e); });
    },
    async clearPractise(id) {
      const progress = await repo.updateProgress(id, clearPractise);
      if (get().profile?.id === id) set({ progress });
    },
    async deleteProfile(id) {
      await repo.deleteProfile(id);
      const profiles = await repo.profiles();
      if (get().profile?.id !== id) { set({ profiles }); return; }
      audio.stopMusic();
      set({ profiles, profile: null, progress: null, memory: null, lesson: null, screen: { name: profiles.length ? 'profiles' : 'onboarding' } });
    },
    async deleteAllData() {
      await repo.clearAll();
      audio.stopMusic();
      // A wiped device is a fresh install again: the welcome pages come back.
      set({ profiles: [], profile: null, progress: null, memory: null, lesson: null, household: defaultHousehold(), welcomeSeen: false, screen: { name: 'onboarding' } });
    },
    async storageLost(error) {
      console.error('PhoniX storage failed; continuing in memory for this session', error);
      set({ persistent: false });
      await safeRecord(deps, 'storage-failed', error);
    },
    dismissStorageNotice: () => set({ storageNoticeDismissed: true }),
  };
}

export function createAppStore(deps: AppDeps): StoreApi<AppState> {
  return createStore<AppState>()((set, get) => ({
    ...coreSlice(deps, set, get), ...lessonSlice(deps, set, get), ...memorySlice(deps, set, get),
  }));
}

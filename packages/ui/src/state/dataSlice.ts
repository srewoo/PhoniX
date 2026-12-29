import type { StoreApi } from 'zustand/vanilla';
import type { AppState } from './appStore';
import type { AppDeps } from './deps';

export interface DataActions {
  /** Every explorer, their progress and the settings, as a JSON backup string for a grown-up to save. */
  exportData(): Promise<string>;
  /** A backup file was handed to the browser or the phone's share sheet today: the reminder rests. */
  noteBackup(): Promise<void>;
  /** Replaces all data on this device with a backup made by `exportData`. Throws (and changes nothing) if it is not valid. */
  importData(json: string): Promise<void>;
  /** Adds a backup to what is on this device: nothing earned on either side is lost. Throws if it is not valid. */
  mergeData(json: string): Promise<void>;
  /** A grown-up picked a lesson for these explorers (null clears it). */
  assignUnit(profileIds: readonly string[], unitId: string | null): Promise<void>;
}

type Set = StoreApi<AppState>['setState'];
type Get = StoreApi<AppState>['getState'];

export function dataSlice(deps: AppDeps, set: Set, get: Get): DataActions {
  const { repo, audio, clock } = deps;

  /** Rereads everything from storage and goes to the explorer screen: no copy in memory survives a restore. */
  async function reload(): Promise<void> {
    audio.stopMusic();
    const [household, profiles] = await Promise.all([repo.household(), repo.profiles()]);
    audio.setAccent(household.accent);
    audio.setLanguage?.(household.language ?? 'en');
    audio.setVolumes({ music: household.musicVolume, sfx: household.sfxVolume });
    set({ household, profiles, profile: null, progress: null, memory: null, lesson: null, screen: { name: profiles.length ? 'profiles' : 'onboarding' } });
  }

  return {
    exportData: () => repo.exportAll(),
    noteBackup: () => get().updateHousehold({ lastBackupOn: clock.today() }),
    async importData(json) {
      await repo.importAll(json);
      await reload();
    },
    async mergeData(json) {
      await repo.mergeAll(json);
      await reload();
    },
    async assignUnit(profileIds, unitId) {
      // One at a time: each save rewrites the whole explorer list.
      for (const id of profileIds) await get().updateProfile(id, { assignedUnit: unitId ?? undefined });
    },
  };
}

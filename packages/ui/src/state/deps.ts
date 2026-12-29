import type { Clock, Diagnostics, ProgressRepo } from '@phonix/core';
import type { AudioPort } from '../audio/types';

/** Hands a text file to the grown-up: a download in a browser, the share sheet in the Android app. Rejects if it cannot. */
export type SaveFile = (name: string, text: string, type: string) => Promise<void>;

export interface AppDeps {
  readonly repo: ProgressRepo;
  readonly diagnostics: Diagnostics;
  readonly audio: AudioPort;
  readonly clock: Clock;
  readonly persistent: boolean;
  readonly newId: () => string;
  /** Absent = the browser download. */
  readonly saveFile?: SaveFile;
}

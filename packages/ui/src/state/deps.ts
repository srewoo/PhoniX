import type { Clock, Diagnostics, ProgressRepo } from '@phonix/core';
import type { AudioPort } from '../audio/types';

export interface AppDeps {
  readonly repo: ProgressRepo;
  readonly diagnostics: Diagnostics;
  readonly audio: AudioPort;
  readonly clock: Clock;
  readonly persistent: boolean;
  readonly newId: () => string;
}

import { useEffect, useState } from 'react';
import type { Profile, ProfileProgress } from '@phonix/core';
import { useApp, useDeps } from '../../state/AppProvider';

export type ExplorerRow = { readonly profile: Profile; readonly progress: ProfileProgress };

/** Loads every explorer's progress. `rows` is null while loading; `failed` if reading threw. */
export function useExplorerRows() {
  const { repo } = useDeps();
  const profiles = useApp((s) => s.profiles);
  const [rows, setRows] = useState<ExplorerRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    Promise.all(profiles.map(async (profile) => ({ profile, progress: await repo.progress(profile.id) })))
      .then((r) => { if (live) setRows(r); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [profiles, repo]);
  return { rows, setRows, failed, setFailed };
}

export const explorerName = (p: Profile): string => p.name || `${p.owlColour} owl`;

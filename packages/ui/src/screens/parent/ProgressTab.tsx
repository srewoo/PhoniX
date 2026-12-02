import { useEffect, useState } from 'react';
import { practiseList, type Profile, type ProfileProgress } from '@phonix/core';
import { WORLDS } from '@phonix/content';
import { Grapheme } from '../../components/GraphemeLabel';
import { PractiseList } from './PractiseList';
import { useApp, useDeps } from '../../state/AppProvider';

type Row = { profile: Profile; progress: ProfileProgress };

export function ProgressTab() {
  const { repo, clock } = useDeps();
  const profiles = useApp((s) => s.profiles);
  const [rows, setRows] = useState<Row[] | null>(null);
  const clearPractise = useApp((s) => s.clearPractise);
  const [failed, setFailed] = useState(false);
  const clear = async (id: string) => {
    try {
      await clearPractise(id);
      setRows((r) => r?.map((row) => (row.profile.id === id ? { ...row, progress: { ...row.progress, practise: undefined } } : row)) ?? r);
    } catch { setFailed(true); }
  };
  useEffect(() => {
    let live = true;
    Promise.all(profiles.map(async (profile) => ({ profile, progress: await repo.progress(profile.id) })))
      .then((r) => { if (live) setRows(r); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [profiles, repo]);
  if (failed) return <p role="alert">Progress could not be read. Try closing and reopening the app.</p>;
  if (!rows) return <p aria-busy="true">Loading progress</p>;
  if (rows.length === 0) return <p>No explorers yet. Add one from the explorer screen.</p>;
  const last7 = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(`${clock.today()}T00:00:00Z`) - i * 86_400_000).toISOString().slice(0, 10));
  return (
    <div className="parent__grid">
      {rows.map(({ profile, progress }) => {
        const weak = Object.values(progress.srs).filter((i) => i.box <= 2).map((i) => i.itemId);
        const revisit = weak.filter((id) => id.startsWith('g:')).map((id) => id.slice(2));
        const words = weak.filter((id) => id.startsWith('w:') || id.startsWith('h:')).map((id) => id.slice(2));
        return (
          <article key={profile.id} className="parent__card">
            <h2>{profile.name || `${profile.owlColour} owl`} ({profile.level})</h2>
            <ul>
              {WORLDS.map((w) => {
                const done = w.units.filter((u) => progress.unitResults[u.id]).length;
                return done > 0 ? <li key={w.id}>{w.title}: {done} of {w.units.length} units</li> : null;
              })}
            </ul>
            <p>Sounds to revisit: {revisit.length ? revisit.map((id, i) => <span key={id}>{i > 0 && ', '}<Grapheme id={id} /></span>) : 'none right now'}</p>
            {words.length > 0 && <p>Words to revisit: {words.join(', ')}</p>}
            <PractiseList entries={practiseList(progress)} name={profile.name || `${profile.owlColour} owl`} onClear={() => void clear(profile.id)} />
            <p>Minutes in the last 7 days: {last7.reduce((sum, d) => sum + (progress.minutesByDay[d] ?? 0), 0)}</p>
          </article>
        );
      })}
    </div>
  );
}

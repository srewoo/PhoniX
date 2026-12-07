import { practiseList } from '@phonix/core';
import { PractiseList } from './PractiseList';
import { SummaryLists } from './SummaryLists';
import { UnitTable } from './UnitTable';
import { summarise } from './progressSummary';
import { explorerName, useExplorerRows } from './useExplorerRows';
import { useApp, useDeps } from '../../state/AppProvider';

export function ProgressTab() {
  const { clock } = useDeps();
  const clearPractise = useApp((s) => s.clearPractise);
  const { rows, setRows, failed, setFailed } = useExplorerRows();
  const clear = async (id: string) => {
    try {
      await clearPractise(id);
      setRows((r) => r?.map((row) => (row.profile.id === id ? { ...row, progress: { ...row.progress, practise: undefined } } : row)) ?? r);
    } catch { setFailed(true); }
  };
  if (failed) return <p role="alert">Progress could not be read. Try closing and reopening the app.</p>;
  if (!rows) return <p aria-busy="true">Loading progress</p>;
  if (rows.length === 0) return <p>No explorers yet. Add one from the explorer screen.</p>;
  return (
    <div className="parent__grid">
      {rows.map(({ profile, progress }) => {
        const summary = summarise(progress, clock.today());
        return (
          <article key={profile.id} className="parent__card">
            <h2>{explorerName(profile)} ({profile.level})</h2>
            <ul>
              {summary.worlds.map((w) => <li key={w.id}>{w.title}: {w.rows.length} of {w.total} units</li>)}
            </ul>
            {summary.worlds.map((w) => <UnitTable key={w.id} world={w} />)}
            <SummaryLists summary={summary} />
            <PractiseList entries={practiseList(progress)} name={explorerName(profile)} onClear={() => void clear(profile.id)} />
            <p>Minutes in the last 7 days: {summary.minutes7}</p>
          </article>
        );
      })}
    </div>
  );
}

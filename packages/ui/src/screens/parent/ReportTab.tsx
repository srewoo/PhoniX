import { useState } from 'react';
import { Button } from '../../components/Button';
import { SummaryLists } from './SummaryLists';
import { summarise } from './progressSummary';
import { explorerName, useExplorerRows } from './useExplorerRows';
import { useDeps } from '../../state/AppProvider';
import './report.css';

/** A one-page summary for a teacher or tutor. The print stylesheet shows only `.report`. */
export function ReportTab() {
  const { clock } = useDeps();
  const { rows, failed } = useExplorerRows();
  const [chosen, setChosen] = useState<string | null>(null);
  if (failed) return <p role="alert">Progress could not be read. Try closing and reopening the app.</p>;
  if (!rows) return <p aria-busy="true">Loading progress</p>;
  if (rows.length === 0) return <p>No explorers yet. Add one from the explorer screen.</p>;
  const row = rows.find((r) => r.profile.id === chosen) ?? rows[0];
  if (!row) return null;
  const today = clock.today();
  const summary = summarise(row.progress, today);
  return (
    <div className="report-tab">
      <div className="report-tab__controls">
        <label>Explorer{' '}
          <select value={row.profile.id} onChange={(e) => setChosen(e.target.value)}>
            {rows.map((r) => <option key={r.profile.id} value={r.profile.id}>{explorerName(r.profile)}</option>)}
          </select>
        </label>
        <Button variant="primary" size="md" onClick={() => window.print()}>Print or save as PDF</Button>
      </div>
      <article className="report" aria-label={`Report for ${explorerName(row.profile)}`}>
        <h2>PhoniX progress report: {explorerName(row.profile)}</h2>
        <p>Level: {row.profile.level}. Period: {summary.firstDay ?? today} to {today}.</p>
        <h3>Units mastered</h3>
        {summary.worlds.length === 0 ? <p>No units played yet.</p> : (
          <ul>{summary.worlds.map((w) => <li key={w.id}>{w.title}: {w.mastered} of {w.total} mastered, {w.rows.length} played</li>)}</ul>
        )}
        <SummaryLists summary={summary} />
        <h3>Time</h3>
        <p>Minutes in the last 7 days: {summary.minutes7}. In the last 28 days: {summary.minutes28}.</p>
      </article>
    </div>
  );
}

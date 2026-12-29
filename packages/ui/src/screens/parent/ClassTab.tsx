import { useState } from 'react';
import { Button } from '../../components/Button';
import { useDeps } from '../../state/AppProvider';
import { AssignLesson } from './AssignLesson';
import { classCsv, classRow } from './classOverview';
import { downloadFile, inNativeShell } from './files';
import { useExplorerRows } from './useExplorerRows';

/** Every explorer on one screen, for a teacher or a parent of several children. */
export function ClassTab() {
  const { clock, saveFile } = useDeps();
  const { rows, failed } = useExplorerRows();
  const [problem, setProblem] = useState(false);
  if (failed) return <p role="alert">Progress could not be read. Try closing and reopening the app.</p>;
  if (!rows) return <p aria-busy="true">Loading progress</p>;
  if (rows.length === 0) return <p>No explorers yet. Add one from the explorer screen.</p>;
  const today = clock.today();
  const lines = rows.map((r) => classRow(r, today));
  const save = async () => {
    setProblem(false);
    try {
      await (saveFile ?? downloadFile)(`phonix-class-${today}.csv`, classCsv(lines), 'text/csv');
    } catch {
      setProblem(true);
    }
  };
  return (
    <div className="parent__stack">
      <h2>All explorers</h2>
      <div className="parent__scroll" tabIndex={0} role="region" aria-label="All explorers table">
        <table className="parent__table">
          <thead><tr>
            <th scope="col">Explorer</th><th scope="col">Next lesson</th><th scope="col">Sounds to revisit</th>
            <th scope="col" className="num">Mastered</th><th scope="col" className="num">Minutes, 7 days</th><th scope="col">Last played</th>
          </tr></thead>
          <tbody>{lines.map((r) => (
            <tr key={r.id}>
              <th scope="row">{r.name}<small>{r.level}</small></th>
              <td>{r.nextUnit ?? 'Level finished'}{r.assigned && <small>You picked: {r.assigned}</small>}</td>
              <td>{r.toRevisit.slice(0, 6).join(', ') || 'none right now'}{r.toRevisit.length > 6 && ` and ${r.toRevisit.length - 6} more`}</td>
              <td className="num">{r.mastered}</td><td className="num">{r.minutes7}</td><td>{r.lastPlayed ?? 'not yet'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {(saveFile !== undefined || !inNativeShell()) && <Button variant="quiet" size="md" onClick={() => void save()}>Save as a spreadsheet (CSV)</Button>}
      {problem && <p role="alert">The spreadsheet could not be saved on this device.</p>}
      <AssignLesson rows={lines} />
      <p>Children on other devices? Save a backup on each one, then open them here under Privacy and choose Combine.</p>
    </div>
  );
}

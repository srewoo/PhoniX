import { useState } from 'react';
import { plainText } from '@phonix/core';
import { WORLDS } from '@phonix/content';
import { Button } from '../../components/Button';
import { useApp } from '../../state/AppProvider';
import type { ClassRow } from './classOverview';
import { useGuarded } from './useGuarded';

const EVERYONE = 'everyone';

/** Picks a lesson for one explorer or for all of them. It appears at the top of their map until it is played. */
export function AssignLesson({ rows }: { readonly rows: readonly ClassRow[] }) {
  const assignUnit = useApp((s) => s.assignUnit);
  const { run, alert } = useGuarded('pick a lesson');
  const [who, setWho] = useState(EVERYONE);
  const [unitId, setUnitId] = useState('');
  const [said, setSaid] = useState('');
  const ids = who === EVERYONE ? rows.map((r) => r.id) : [who];
  const name = who === EVERYONE ? 'everyone' : rows.find((r) => r.id === who)?.name ?? 'this explorer';
  const save = async (unit: string | null) => {
    setSaid('');
    if (await run(() => assignUnit(ids, unit))) setSaid(unit === null ? `Picked lesson cleared for ${name}.` : `Lesson picked for ${name}.`);
  };
  return (
    <form className="parent__card parent__assign" onSubmit={(e) => { e.preventDefault(); if (unitId) void save(unitId); }}>
      <h3>Pick a lesson</h3>
      <p>It shows at the top of the map until it is played. The rest of the map stays open.</p>
      <label>For
        <select value={who} onChange={(e) => setWho(e.target.value)}>
          <option value={EVERYONE}>Everyone</option>
          {rows.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </label>
      <label>Lesson
        <select value={unitId} onChange={(e) => setUnitId(e.target.value)}>
          <option value="">Choose a lesson</option>
          {WORLDS.map((w) => (
            <optgroup key={w.id} label={w.title}>
              {w.units.map((u) => <option key={u.id} value={u.id}>{plainText(u.title)}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <div className="parent__actions">
        <Button variant="soft" size="md" type="submit" disabled={!unitId}>Pick this lesson</Button>
        <Button variant="quiet" size="md" onClick={() => void save(null)}>Clear picked lesson</Button>
      </div>
      <p role="status">{said}</p>
      {alert}
    </form>
  );
}

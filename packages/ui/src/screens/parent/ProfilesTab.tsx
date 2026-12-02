import { useState } from 'react';
import { Button } from '../../components/Button';
import { useApp } from '../../state/AppProvider';
import { ChildSettings } from './ChildSettings';
import { useGuarded } from './useGuarded';

export function ProfilesTab() {
  const profiles = useApp((s) => s.profiles);
  const deleteProfile = useApp((s) => s.deleteProfile);
  const { run, alert } = useGuarded('delete explorer');
  const [confirming, setConfirming] = useState<string | null>(null);
  if (profiles.length === 0) return <p>No explorers yet.</p>;
  return (
    <>
    {alert}
    <ul className="parent__list">
      {profiles.map((p) => (
        <li key={p.id}>
          <span>{p.name || `${p.owlColour} owl`}, {p.level}</span>
          <ChildSettings profile={p} />
          {confirming === p.id ? (
            <span className="row">
              <span>Delete this explorer and all their progress? This cannot be undone.</span>
              <Button variant="soft" size="md" onClick={() => void run(() => deleteProfile(p.id)).then((ok) => { if (ok) setConfirming(null); })}>Yes, delete</Button>
              <Button variant="quiet" size="md" onClick={() => setConfirming(null)}>Keep</Button>
            </span>
          ) : (
            <Button variant="quiet" size="md" onClick={() => setConfirming(p.id)}>Delete {p.name || 'explorer'}</Button>
          )}
        </li>
      ))}
    </ul>
    </>
  );
}

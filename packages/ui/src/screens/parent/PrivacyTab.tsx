import { useState } from 'react';
import { Button } from '../../components/Button';
import { useApp } from '../../state/AppProvider';
import { useGuarded } from './useGuarded';

export function PrivacyTab() {
  const deleteAllData = useApp((s) => s.deleteAllData);
  const persistent = useApp((s) => s.persistent);
  const { run, alert } = useGuarded('delete all data');
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="parent__prose">
      <h2>How PhoniX handles data</h2>
      <ul>
        <li>Sounds play from audio files packaged with the app. Nothing about your child leaves this device.</li>
        <li>No accounts, no email, no advertising and no analytics.</li>
        <li>Stored: explorer names (optional), owl colours, levels, lesson results and settings.</li>
        <li>The microphone is never used.</li>
        {!persistent && <li>This browser is blocking storage, so progress lasts only until the app is closed.</li>}
      </ul>
      {confirming ? (
        <div className="row">
          <p>Delete every explorer, all progress and all settings on this device?</p>
          <Button variant="soft" onClick={() => void run(deleteAllData).then((ok) => { if (ok) setConfirming(false); })}>Yes, delete everything</Button>
          <Button variant="quiet" onClick={() => setConfirming(false)}>Keep my data</Button>
        </div>
      ) : (
        <Button variant="quiet" onClick={() => setConfirming(true)}>Delete all data</Button>
      )}
      {alert}
    </div>
  );
}

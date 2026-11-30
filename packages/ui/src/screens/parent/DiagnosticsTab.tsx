import { useEffect, useState } from 'react';
import type { DiagnosticEntry } from '@phonix/core';
import { Button } from '../../components/Button';
import { useDeps } from '../../state/AppProvider';

export function DiagnosticsTab() {
  const { diagnostics } = useDeps();
  const [entries, setEntries] = useState<DiagnosticEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    diagnostics.list().then((e) => { if (live) setEntries(e); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [diagnostics]);
  if (failed) return <p role="alert">The list could not be read. Try closing and reopening the app.</p>;
  if (!entries) return <p aria-busy="true">Loading</p>;
  if (entries.length === 0) return <p>No problems recorded. Missing sounds or errors would be listed here, on this device only.</p>;
  return (
    <div>
      <ul className="parent__list">{entries.map((e, i) => <li key={i}>{new Date(e.at).toLocaleString()}: {e.kind}, {e.detail}</li>)}</ul>
      <Button variant="quiet" onClick={() => void diagnostics.clear().then(() => setEntries([])).catch(() => setFailed(true))}>Clear this list</Button>
    </div>
  );
}

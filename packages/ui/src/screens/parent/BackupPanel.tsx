import { useRef, useState, type ChangeEvent } from 'react';
import { BACKUP_MAX_BYTES, checkBackup } from '@phonix/core';
import { Button } from '../../components/Button';
import { useApp } from '../../state/AppProvider';
import { useGuarded } from './useGuarded';

/** The Capacitor Android shell sets `window.Capacitor`; `<a download>` saves nothing inside its WebView. */
const inNativeShell = (): boolean => {
  const cap: unknown = (globalThis as { Capacitor?: unknown }).Capacitor;
  const probe = typeof cap === 'object' && cap !== null ? (cap as { isNativePlatform?: unknown }).isNativePlatform : undefined;
  return typeof probe === 'function' && (probe as () => unknown).call(cap) === true;
};

const backupName = (): string => `phonix-backup-${new Date().toISOString().slice(0, 10)}.json`;

function downloadFile(json: string): void {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = backupName();
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    // Revoked later: some browsers start the download after the click handler returns.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

const readText = (file: File): Promise<string> => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error ?? new Error('read failed'));
  reader.readAsText(file);
});

/** Save and restore a backup file. Restoring replaces everything on the device, so it asks first. */
export function BackupPanel() {
  const exportData = useApp((s) => s.exportData);
  const importData = useApp((s) => s.importData);
  const saving = useGuarded('save backup');
  const restoring = useGuarded('restore backup');
  const [problem, setProblem] = useState<string | null>(null);
  /** A checked backup waiting for the grown-up to confirm, with the names of its explorers. */
  const [pending, setPending] = useState<{ readonly json: string; readonly names: readonly string[] } | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const android = inNativeShell();

  const save = () => {
    setProblem(null);
    void saving.run(async () => {
      const json = await exportData();
      try {
        downloadFile(json);
      } catch {
        setProblem('The backup could not be saved from this browser.');
      }
    });
  };

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setProblem(null);
    if (!file) return;
    // Checked here too (the repo enforces it) so a huge file is never read into memory.
    if (file.size > BACKUP_MAX_BYTES) { setProblem('That file is too big to be a PhoniX backup.'); return; }
    let text: string;
    try {
      text = await readText(file);
    } catch {
      setProblem('That file could not be read.');
      return;
    }
    // Check the whole file first, so a bad file is refused before anyone is asked to replace their data.
    try {
      setPending({ json: text, names: checkBackup(text) });
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'That file is not a PhoniX backup.');
    }
  };

  const restore = () => {
    if (pending === null) return;
    const { json } = pending;
    setProblem(null);
    const attempt = async () => {
      try {
        await importData(json);
      } catch (error) {
        // The repo's message says what is wrong with the file; run() still records the diagnostic.
        setProblem(error instanceof Error ? error.message : 'That backup could not be restored.');
        throw error;
      }
    };
    void restoring.run(attempt).then((ok) => { if (ok) setPending(null); });
  };

  return (
    <section className="parent__backup" aria-labelledby="backup-title">
      <h3 id="backup-title">Backup</h3>
      {android ? (
        <p>Saving a backup file is not available in the Android app yet. Use the web or Chrome version to save one.</p>
      ) : (
        <Button variant="quiet" onClick={save}>Save a backup</Button>
      )}
      <input ref={picker} type="file" accept="application/json" hidden aria-label="Backup file" onChange={(e) => void choose(e)} />
      {pending === null ? (
        <Button variant="quiet" onClick={() => picker.current?.click()}>Restore from a backup</Button>
      ) : (
        <div className="row">
          <p>This replaces every explorer and all progress on this device with the backup ({pending.names.join(', ')}). Continue?</p>
          <Button variant="soft" onClick={restore}>Yes</Button>
          <Button variant="quiet" onClick={() => setPending(null)}>Keep my data</Button>
        </div>
      )}
      {problem && <p role="alert">{problem}</p>}
      {saving.alert}
    </section>
  );
}

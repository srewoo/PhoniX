import { useRef, useState, type ChangeEvent } from 'react';
import { BACKUP_MAX_BYTES, checkBackup } from '@phonix/core';
import { Button } from '../../components/Button';
import { useApp, useDeps } from '../../state/AppProvider';
import { downloadFile, inNativeShell, readText } from './files';
import { useGuarded } from './useGuarded';

const backupName = (today: string): string => `phonix-backup-${today}.json`;

/** A checked backup file, waiting for the grown-up to say what to do with it. */
interface Pending { readonly json: string; readonly names: readonly string[]; readonly replacing: boolean }

/** Save a backup file, combine one with this device, or restore one. Restoring replaces everything here, so it asks first. */
export function BackupPanel() {
  const exportData = useApp((s) => s.exportData);
  const importData = useApp((s) => s.importData);
  const mergeData = useApp((s) => s.mergeData);
  const noteBackup = useApp((s) => s.noteBackup);
  const { clock, saveFile } = useDeps();
  const saving = useGuarded('save backup');
  const restoring = useGuarded('restore backup');
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const canSave = saveFile !== undefined || !inNativeShell();

  const save = () => {
    setProblem(null);
    void saving.run(async () => {
      const json = await exportData();
      try {
        await (saveFile ?? downloadFile)(backupName(clock.today()), json, 'application/json');
      } catch {
        setProblem('The backup could not be saved on this device.');
        return;
      }
      await noteBackup();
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
      setPending({ json: text, names: checkBackup(text), replacing: false });
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'That file is not a PhoniX backup.');
    }
  };

  const apply = (load: (json: string) => Promise<void>) => {
    if (pending === null) return;
    const { json } = pending;
    setProblem(null);
    const attempt = async () => {
      try {
        await load(json);
      } catch (error) {
        // The repo's message says what is wrong with the file; run() still records the diagnostic.
        setProblem(error instanceof Error ? error.message : 'That backup could not be used.');
        throw error;
      }
    };
    void restoring.run(attempt).then((ok) => { if (ok) setPending(null); });
  };

  return (
    <section className="parent__backup" aria-labelledby="backup-title">
      <h3 id="backup-title">Backup</h3>
      <p>Use a backup to move to a new device, or to join up what a child did on two devices.</p>
      {canSave ? <Button variant="soft" onClick={save}>Save a backup</Button>
        : <p>Saving a backup file does not work in this version of the Android app. Please update it.</p>}
      <input ref={picker} type="file" accept="application/json" hidden aria-label="Backup file" onChange={(e) => void choose(e)} />
      {pending === null && <Button variant="quiet" onClick={() => picker.current?.click()}>Open a backup</Button>}
      {pending && !pending.replacing && (
        <div className="parent__choice">
          <p>This backup has: {pending.names.join(', ')}. Combine it with this device? Nothing either device has earned is lost.</p>
          <div className="parent__actions">
            <Button variant="soft" onClick={() => apply(mergeData)}>Combine</Button>
            <Button variant="quiet" onClick={() => setPending({ ...pending, replacing: true })}>Replace everything instead</Button>
            <Button variant="quiet" onClick={() => setPending(null)}>Cancel</Button>
          </div>
        </div>
      )}
      {pending?.replacing && (
        <div className="parent__choice">
          <p>This replaces every explorer and all progress on this device with the backup ({pending.names.join(', ')}). Continue?</p>
          <div className="parent__actions">
            <Button variant="soft" onClick={() => apply(importData)}>Yes, replace</Button>
            <Button variant="quiet" onClick={() => setPending(null)}>Keep my data</Button>
          </div>
        </div>
      )}
      {problem && <p role="alert">{problem}</p>}
      {saving.alert}
    </section>
  );
}

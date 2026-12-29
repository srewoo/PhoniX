import { useApp } from '../../state/AppProvider';
import { useExplorerRows } from './useExplorerRows';

/** Days of play that are only on this device before the reminder shows. */
export const BACKUP_REMINDER_DAYS = 5;

/** Days on which any explorer played after the last backup. */
export function daysNotBackedUp(playDays: readonly (readonly string[])[], lastBackupOn: string | undefined): number {
  return new Set(playDays.flat().filter((d) => lastBackupOn === undefined || d > lastBackupOn)).size;
}

/** Progress lives on this device only, so the grown-ups' area (never the child's screens) says when a copy is due. */
export function BackupReminder({ onOpen }: { readonly onOpen: () => void }) {
  const last = useApp((s) => s.household.lastBackupOn);
  const { rows } = useExplorerRows();
  const days = daysNotBackedUp((rows ?? []).map((r) => r.progress.playDays), last);
  if (days < BACKUP_REMINDER_DAYS) return null;
  return (
    <aside className="parent__reminder" aria-label="Backup reminder">
      <p><strong>{days} days of play are only on this device.</strong> If the app is removed, they are gone. {last ? `Last backup: ${last}.` : 'There is no backup yet.'}</p>
      <button type="button" className="parent__link" onClick={onOpen}>Save a backup</button>
    </aside>
  );
}

import { useApp } from '../state/AppProvider';
import { Button } from './Button';
import './StorageNotice.css';

/**
 * Calm, grown-up facing notice that progress is only kept in memory (spec section 12).
 * Shown outside the parent gate, once per session, and dismissible.
 */
export function StorageNotice() {
  const persistent = useApp((s) => s.persistent);
  const dismissed = useApp((s) => s.storageNoticeDismissed);
  const dismiss = useApp((s) => s.dismissStorageNotice);
  if (persistent || dismissed) return null;
  return (
    <aside className="storage-notice" aria-label="Note for grown-ups">
      <p>
        <span className="storage-notice__who">For grown-ups:</span> Progress is not being saved on this device right now.
        Playing still works; this session's stars will be gone when the app is closed.
      </p>
      <Button variant="quiet" size="md" onClick={dismiss}>OK, got it</Button>
    </aside>
  );
}

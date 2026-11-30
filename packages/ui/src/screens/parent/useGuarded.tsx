import { useState } from 'react';
import { useDeps } from '../../state/AppProvider';

export const SAVE_ERROR = 'That did not save. Please try again.';

/** Runs a store action; on rejection records a diagnostic and exposes a calm inline error. Resolves true on success. */
export function useGuarded(label: string) {
  const { diagnostics } = useDeps();
  const [failed, setFailed] = useState(false);
  const run = async (action: () => Promise<void>): Promise<boolean> => {
    try {
      await action();
      setFailed(false);
      return true;
    } catch (error) {
      setFailed(true);
      const message = error instanceof Error ? error.message : String(error);
      await diagnostics.record('parent-action-failed', `${label}: ${message}`).catch(() => undefined);
      return false;
    }
  };
  const alert = failed ? <p role="alert">{SAVE_ERROR}</p> : null;
  return { run, alert };
}

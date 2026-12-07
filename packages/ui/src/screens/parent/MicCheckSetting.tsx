import { useState } from 'react';
import type { Profile } from '@phonix/core';
import { langOf, installSpeechPack } from '../../speech/onDeviceRecognition';
import { useMicSupport } from '../../speech/useMicSupport';
import { useApp } from '../../state/AppProvider';
import { useGuarded } from './useGuarded';

/**
 * Grown-up switch for the on-device "Read it to me" check. Off by default. It can be turned on only after "Check this device"
 * finds on-device recognition available (the check is never run by itself, see useMicSupport).
 */
export function MicCheckSetting({ profile }: { readonly profile: Profile }) {
  const updateProfile = useApp((s) => s.updateProfile);
  const accent = useApp((s) => s.household.accent);
  const { support, checking, check } = useMicSupport();
  const { run, alert } = useGuarded('microphone setting');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const on = profile.micCheck === true;
  const download = async () => {
    setBusy(true);
    setFailed(false);
    const ok = await installSpeechPack(langOf(accent));
    setBusy(false);
    setFailed(!ok);
    check();
  };
  const reason = support === 'unavailable'
    ? 'Not available: this device or browser cannot recognise speech on the device. Nothing is ever sent away, so the check stays hidden.'
    : checking ? 'Checking this device…' : null;
  return (
    <>
      <label>
        <input type="checkbox" checked={on} disabled={!on && support !== 'available'}
          onChange={(e) => void run(() => updateProfile(profile.id, { micCheck: e.target.checked }))} />
        <span>Read-aloud check with the microphone (on this device only) <small>(adds a "Read it to me" button: the child says a word and the device listens. The sound is processed on this device, never recorded, stored or sent anywhere. Only how many tries were heard is kept. Always encouraging, never scored. Your browser will ask for microphone permission.)</small></span>
      </label>
      {!on && support === null && !checking && (
        <p>
          <button type="button" className="btn btn--soft btn--md" onClick={check}>Check this device for on-device speech</button>
        </p>
      )}
      {reason && <p className="parent__note" role="status">{reason}</p>}
      {support === 'downloadable' && (
        <p>
          <button type="button" className="btn btn--soft btn--md" disabled={busy} onClick={() => void download()}>
            {busy ? 'Downloading…' : 'Download the speech pack (about 50 MB, once)'}
          </button>
          {failed && <span role="status"> The download did not finish. Please try again.</span>}
        </p>
      )}
      {alert}
    </>
  );
}

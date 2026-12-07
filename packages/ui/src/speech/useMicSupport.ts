import { useCallback, useEffect, useRef, useState } from 'react';
import { langOf, micCheckSupport, type Support } from './onDeviceRecognition';
import { useApp } from '../state/AppProvider';

/**
 * On-device read-aloud support for the household accent's language, asked only when a grown-up presses "Check this device".
 * Never asked on mount: in some Chromium builds `SpeechRecognition.available()` crashes the page (seen in headless Chromium
 * 159), so it must never run without a grown-up asking. `support` is null until checked; `checking` while asking.
 */
export function useMicSupport(): { readonly support: Support | null; readonly checking: boolean; readonly check: () => void } {
  const accent = useApp((s) => s.household.accent);
  const [support, setSupport] = useState<Support | null>(null);
  const [checking, setChecking] = useState(false);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => { setSupport(null); }, [accent]);
  const check = useCallback(() => {
    setChecking(true);
    void micCheckSupport(langOf(accent)).then((s) => {
      if (!live.current) return;
      setSupport(s);
      setChecking(false);
    });
  }, [accent]);
  return { support, checking, check };
}

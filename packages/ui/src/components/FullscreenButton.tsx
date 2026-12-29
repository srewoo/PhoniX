import { useEffect, useState } from 'react';
import { Button } from './Button';
import './FullscreenButton.css';

/** Quiet, top-right full screen toggle. Renders nothing where the Fullscreen API is unavailable. */
export function FullscreenButton() {
  const [active, setActive] = useState(() => Boolean(document.fullscreenElement));
  useEffect(() => {
    const sync = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  if (!document.fullscreenEnabled) return null;
  const toggle = () => {
    const run = active ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    run.catch((e: unknown) => console.warn("PhoniX: full screen request failed", e)); // label stays unchanged
  };
  return (
    <Button variant="quiet" size="md" className="fullscreen-btn" onClick={toggle}>
      {active ? 'Leave full screen' : 'Full screen'}
    </Button>
  );
}

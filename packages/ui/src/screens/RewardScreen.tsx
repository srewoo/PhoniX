import { useEffect } from 'react';
import { BADGES, OWL_ITEMS } from '@phonix/core';
import { findUnit } from '@phonix/content';
import { Button } from '../components/Button';
import { Owl } from '../components/Owl';
import { Stars } from '../components/Stars';
import { useApp, useDeps } from '../state/AppProvider';

export function RewardScreen() {
  const { audio } = useDeps();
  const result = useApp((s) => s.lastResult);
  const profile = useApp((s) => s.profile);
  const progress = useApp((s) => s.progress);
  const go = useApp((s) => s.go);
  useEffect(() => { void audio.play('praise.8'); }, [audio]);
  if (!result || !profile || !progress) return null;
  const title = findUnit(result.unitId)?.unit.title ?? '';
  return (
    <main className="screen screen--centre">
      <Owl colour={profile.owlColour} mood="happy" items={progress.equipped} size={180} label="Your owl is happy" />
      <h1>You finished {title}</h1>
      <Stars count={result.stars} />
      {result.newSticker && <p>A new sticker is in your sticker book.</p>}
      {result.newOwlItems.map((id) => <p key={id}>Your owl can now wear the {OWL_ITEMS.find((i) => i.id === id)?.label}.</p>)}
      {result.newBadges.map((id) => <p key={id}>New badge: {BADGES.find((b) => b.id === id)?.label}.</p>)}
      <Button variant="primary" onClick={() => go({ name: 'map' })}>Back to the map</Button>
    </main>
  );
}

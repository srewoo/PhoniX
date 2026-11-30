import { OWL_ITEMS } from '@phonix/core';
import { Button } from '../components/Button';
import { Owl } from '../components/Owl';
import { useApp, useDeps } from '../state/AppProvider';
import './collection.css';

export function OwlWardrobe() {
  const { diagnostics } = useDeps();
  const profile = useApp((s) => s.profile);
  const progress = useApp((s) => s.progress);
  const equip = useApp((s) => s.equip);
  const go = useApp((s) => s.go);
  if (!profile || !progress) return null;
  const toggle = async (id: string) => {
    try {
      await equip(progress.equipped.includes(id) ? progress.equipped.filter((x) => x !== id) : [...progress.equipped, id]);
    } catch (e) {
      try { await diagnostics.record('equip-failed', e instanceof Error ? e.message : String(e)); } catch { /* best effort */ }
    }
  };
  return (
    <main className="screen collection">
      <h1>Dress your owl</h1>
      <Owl colour={profile.owlColour} mood="happy" items={progress.equipped} size={180} label="Your owl" />
      <ul className="wardrobe">
        {OWL_ITEMS.map((item) => (
          <li key={item.id}>
            {progress.owlItems.includes(item.id) ? (
              <label className="chip">
                <input type="checkbox" checked={progress.equipped.includes(item.id)} onChange={() => void toggle(item.id)} /> {item.label}
              </label>
            ) : (
              <span className="chip chip--locked">{item.label}: {item.starsNeeded} stars</span>
            )}
          </li>
        ))}
      </ul>
      <Button variant="primary" onClick={() => go({ name: 'map' })}>Back to the map</Button>
    </main>
  );
}

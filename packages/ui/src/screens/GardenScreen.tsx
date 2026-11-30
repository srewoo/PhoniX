import { FREEZES_PER_WEEK, garden } from '@phonix/core';
import { Button } from '../components/Button';
import { useApp, useDeps } from '../state/AppProvider';
import './collection.css';

export function GardenScreen() {
  const { clock } = useDeps();
  const progress = useApp((s) => s.progress);
  const go = useApp((s) => s.go);
  if (!progress) return null;
  const g = garden(progress.playDays, clock.today());
  const days = [...new Set(progress.playDays)].sort();
  const restLeft = Math.max(0, FREEZES_PER_WEEK - g.freezesUsedThisWeek);
  return (
    <main className="screen collection">
      <h1>Your garden</h1>
      {days.length === 0 ? <p>Play your first adventure and a seed will sprout here.</p> : (
        <>
          <p>{g.run > 1 ? `You have visited ${g.run} days in a row.` : 'Every visit grows something new.'}</p>
          <p>Free rest days this week: {restLeft}. Your garden is always here when you come back.</p>
          <ul className="garden" aria-label="Your plants">
            {days.map((d, i) => <li key={d} aria-label={`Plant from ${d}`} className={`plant plant--${(i % 3) + 1}`} />)}
          </ul>
        </>
      )}
      <div className="row">
        <Button variant="soft" onClick={() => go({ name: 'wardrobe' })}>Dress your owl</Button>
        <Button variant="primary" onClick={() => go({ name: 'map' })}>Back to the map</Button>
      </div>
    </main>
  );
}

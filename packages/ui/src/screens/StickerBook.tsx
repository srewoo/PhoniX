import { BADGES, spokenText } from '@phonix/core';
import { WORLDS } from '@phonix/content';
import { Button } from '../components/Button';
import { RichText } from '../components/GraphemeLabel';
import { useTone } from '../components/tone';
import { useApp } from '../state/AppProvider';
import { storyOpen } from './placementLogic';
import './collection.css';

export function StickerBook() {
  const progress = useApp((s) => s.progress);
  const go = useApp((s) => s.go);
  const tone = useTone();
  if (!progress) return null;
  const started = WORLDS.map((world) => ({ world, earned: world.units.filter((u) => progress.stickers.includes(u.id)) })).filter((w) => w.earned.length > 0);
  return (
    <main className="screen collection">
      <h1>{tone('stickerBookTitle')}</h1>
      <section aria-labelledby="badges">
        <h2 id="badges">Badges</h2>
        <ul className="row badges">
          {BADGES.map((b) => {
            const on = progress.badges.includes(b.id);
            return <li key={b.id} className={`badge ${on ? 'badge--on' : ''}`}>{b.label}{on ? '' : ' (not yet)'}</li>;
          })}
        </ul>
      </section>
      {started.map(({ world, earned }) => (
        <section key={world.id} aria-labelledby={`sb-${world.id}`} className="sticker-page">
          <h2 id={`sb-${world.id}`}>{world.title}</h2>
          <p>{earned.length === world.units.length ? `All ${earned.length} collected` : `${earned.length} of ${world.units.length} collected`}</p>
          <ul className="stickers">
            {earned.map((u) => (
              <li key={u.id} className="sticker-cell"><span role="img" aria-label={`Sticker for ${spokenText(u.title)}`} className={`sticker sticker--w${world.id}`}><RichText text={u.title} /></span></li>
            ))}
          </ul>
          {world.storybook && storyOpen(world.id, progress) && (
            <Button variant="soft" onClick={() => go({ name: 'story', worldId: world.id })}>Read {world.storybook.title}</Button>
          )}
        </section>
      ))}
      {started.length === 0 && <p>Finish a lesson and its sticker goes here.</p>}
      {started.length > 0 && started.length < WORLDS.length && <p>{WORLDS.length - started.length} more lands to visit.</p>}
      <Button variant="primary" onClick={() => go({ name: 'map' })}>Back to the map</Button>
    </main>
  );
}

import { BADGES, spokenText } from '@phonix/core';
import { WORLDS } from '@phonix/content';
import { Button } from '../components/Button';
import { RichText } from '../components/GraphemeLabel';
import { useTone } from '../components/tone';
import { useApp } from '../state/AppProvider';
import { worldComplete } from './placementLogic';
import './collection.css';

export function StickerBook() {
  const progress = useApp((s) => s.progress);
  const go = useApp((s) => s.go);
  const tone = useTone();
  if (!progress) return null;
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
      {WORLDS.map((world) => (
        <section key={world.id} aria-labelledby={`sb-${world.id}`} className="sticker-page">
          <h2 id={`sb-${world.id}`}>{world.title}</h2>
          <ul className="stickers">
            {world.units.map((u) => progress.stickers.includes(u.id)
              ? <li key={u.id} className="sticker-cell"><span role="img" aria-label={`Sticker for ${spokenText(u.title)}`} className={`sticker sticker--w${world.id}`}><RichText text={u.title} /></span></li>
              : <li key={u.id} className="sticker-cell"><span className="sticker sticker--empty">not yet</span></li>)}
          </ul>
          {world.storybook && worldComplete(world.id, progress) && (
            <Button variant="soft" onClick={() => go({ name: 'story', worldId: world.id })}>Read {world.storybook.title}</Button>
          )}
        </section>
      ))}
      <Button variant="primary" onClick={() => go({ name: 'map' })}>Back to the map</Button>
    </main>
  );
}

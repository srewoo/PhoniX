import { useState } from 'react';
import { storyAudioKey, tokenize, wordAudioKey } from '@phonix/core';
import { WORLDS } from '@phonix/content';
import { Button } from '../components/Button';
import { useApp, useDeps } from '../state/AppProvider';
import './collection.css';

export function StorybookReader({ worldId }: { readonly worldId: number }) {
  const { audio } = useDeps();
  const go = useApp((s) => s.go);
  const [page, setPage] = useState(0);
  const book = WORLDS.find((w) => w.id === worldId)?.storybook;
  if (!book) return null;
  const current = book.pages[page];
  const turn = (next: number) => { audio.stopVoice(); setPage(next); };
  return (
    <main className="screen story">
      <h1>{book.title}</h1>
      {current?.picture && <p className="story__picture" aria-hidden="true">{current.picture}</p>}
      <p className="story__text">
        {tokenize(current?.text ?? '').map((t, i) => (
          <button key={`${page}-${i}`} className="story__word" onClick={() => void audio.play(wordAudioKey(t))}>{t}</button>
        ))}
      </p>
      <div className="row">
        <Button variant="soft" onClick={() => void audio.play(storyAudioKey(worldId, page))}>Read this page to me</Button>
        <Button variant="quiet" disabled={page === 0} onClick={() => turn(page - 1)}>Previous page</Button>
        {page < book.pages.length - 1
          ? <Button variant="primary" onClick={() => turn(page + 1)}>Next page</Button>
          : <Button variant="primary" onClick={() => go({ name: 'stickers' })}>The end</Button>}
      </div>
      <p>Page {page + 1} of {book.pages.length}</p>
    </main>
  );
}

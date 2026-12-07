import { useEffect, useState } from 'react';
import { displayTokens, storyAudioKey, wordAudioKey } from '@phonix/core';
import { WORLDS } from '@phonix/content';
import { preloadPictures } from '../state/lessonPictures';
import { SpeakButton } from '../components/SpeakButton';
import { MicCheck } from '../components/MicCheck';
import { Picture } from '../components/Picture';
import { useApp, useDeps } from '../state/AppProvider';
import './collection.css';

export function StorybookReader({ worldId }: { readonly worldId: number }) {
  const { audio } = useDeps();
  const go = useApp((s) => s.go);
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const [page, setPage] = useState(0);
  /** The story word the child last tapped: the one the optional microphone check listens for. */
  const [picked, setPicked] = useState<string | null>(null);
  const book = WORLDS.find((w) => w.id === worldId)?.storybook;
  const upcoming = book?.pages[page + 1]?.picture;
  useEffect(() => { if (upcoming) preloadPictures([upcoming]); }, [upcoming]);
  if (!book) return null;
  const current = book.pages[page];
  const turn = (next: number) => { audio.stopVoice(); setPage(next); setPicked(null); };
  return (
    <main className="screen story">
      <h1>{book.title}</h1>
      {current?.picture && <p className="story__picture" aria-hidden="true"><Picture emoji={current.picture} /></p>}
      <p className="story__text">
        {/* The page keeps its capitals and punctuation (concepts of print); the token only picks the word clip. */}
        {displayTokens(current?.text ?? '').map((t, i) => (
          <button key={`${page}-${i}`} className="story__word" aria-label={t.shown.replace(/[^A-Za-z]/g, '')} onClick={() => { setPicked(t.token); void audio.play(wordAudioKey(t.token)); }}>{t.shown}</button>
        ))}
      </p>
      {picked && <MicCheck word={picked} />}
      <div className="row">
        <SpeakButton className="btn btn--soft btn--lg" audio={audio} level={level} icon="🔊" speak="instruction.label-read-page"
          onClick={() => void audio.play(storyAudioKey(worldId, page))}>Read this page to me</SpeakButton>
        <SpeakButton className="btn btn--quiet btn--lg" audio={audio} level={level} icon="⬅️" speak="instruction.label-previous-page"
          disabled={page === 0} onClick={() => turn(page - 1)}>Previous page</SpeakButton>
        {page < book.pages.length - 1
          ? <SpeakButton className="btn btn--primary btn--lg" audio={audio} level={level} icon="➡️" speak="instruction.label-next-page"
            onClick={() => turn(page + 1)}>Next page</SpeakButton>
          : <SpeakButton className="btn btn--primary btn--lg" audio={audio} level={level} icon="⭐" speak="instruction.label-the-end"
            onClick={() => go({ name: 'stickers' })}>The end</SpeakButton>}
      </div>
      <p>Page {page + 1} of {book.pages.length}</p>
    </main>
  );
}

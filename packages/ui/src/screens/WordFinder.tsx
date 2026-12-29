import { useState, type FormEvent } from 'react';
import { wordAudioKey } from '@phonix/core';
import { HEART_WORDS, pictureBank, wordGraphemes } from '@phonix/content';
import { Button } from '../components/Button';
import { ChunkedWord } from '../components/ChunkedWord';
import { Picture } from '../components/Picture';
import { useApp, useDeps, useStoreApi } from '../state/AppProvider';
import { resetScreen } from '../state/selectors';
import { HeartCard } from './HeartCard';
import './WordFinder.css';

const clean = (text: string): string => text.trim().toLowerCase();

function Found({ word }: { readonly word: string }) {
  const { audio } = useDeps();
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const picture = pictureBank().get(word)?.picture;
  const sounds = wordGraphemes(word);
  if (!sounds && !HEART_WORDS[word]) {
    return <p role="status">PhoniX does not teach “{word}” yet, so it cannot show its sounds. Try a word such as ship, night or cake.</p>;
  }
  return (
    <section className="finder__result" aria-label={`The word ${word}`}>
      {picture && <Picture emoji={picture} />}
      {sounds ? <ChunkedWord key={word} word={word} audio={audio} level={level} className="finder__word" /> : <HeartCard word={word} audio={audio} />}
      <p>{sounds ? 'Tap a mark under the word to hear that sound.' : 'A heart word: the letters with a heart do not make their usual sound.'}</p>
      <Button variant="soft" onClick={() => void audio.play(wordAudioKey(word))}>Hear the word</Button>
    </section>
  );
}

/** Any word PhoniX teaches, with a mark for each of its sounds. No profile needed and nothing is scored. */
export function WordFinder({ word }: { readonly word: string }) {
  const go = useApp((s) => s.go);
  const store = useStoreApi();
  const [typed, setTyped] = useState(word);
  const search = (e: FormEvent) => { e.preventDefault(); if (clean(typed)) go({ name: 'word', word: clean(typed) }); };
  return (
    <main className="screen finder">
      <h1>Sound out a word</h1>
      <form className="finder__form" onSubmit={search}>
        <label htmlFor="finder-word">Type a word</label>
        <input id="finder-word" value={typed} maxLength={30} autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search"
          onChange={(e) => setTyped(e.target.value)} />
        <Button variant="primary" type="submit">Show me</Button>
      </form>
      {word && <Found word={word} />}
      <Button variant="quiet" size="md" onClick={() => go(resetScreen(store.getState()))}>Back</Button>
    </main>
  );
}

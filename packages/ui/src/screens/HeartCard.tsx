import { wordAudioKey } from '@phonix/core';
import { HEART_WORDS } from '@phonix/content';
import type { AudioPort } from '../audio/types';

/**
 * Heart word card (spec section 4): the regular letters are plain, the tricky letters carry a heart, so the child
 * decodes what they can and learns the rest by heart. Tapping says the word.
 */
export function HeartCard({ word, audio }: { readonly word: string; readonly audio: AudioPort }) {
  const info = HEART_WORDS[word] ?? { shown: word, tricky: [] };
  return (
    <article className="meet__card heart">
      <button className="meet__grapheme heart__word" aria-label={`Heart word ${info.shown}`} onClick={() => void audio.play(wordAudioKey(word))}>
        {[...info.shown].map((ch, i) => (
          <span key={i} className={info.tricky.includes(i) ? 'heart__tricky' : 'heart__plain'}>
            {info.tricky.includes(i) && <span className="heart__mark" aria-hidden="true">♥</span>}
            {ch}
          </span>
        ))}
      </button>
    </article>
  );
}

import { useState } from 'react';
import { pictureSrc } from '@phonix/content';
import './Picture.css';

interface Props {
  /** The word's picture as the content stores it (an emoji). The bundled illustration is looked up from it. */
  readonly emoji: string;
  /**
   * Decorative by default (alt=""): a picture that is an answer choice is named by its button (aria-label = the word), and
   * a picture beside text adds nothing a screen reader needs. Pass `alt` only for a picture that stands alone with no name.
   */
  readonly alt?: string;
  /** Soft pop-in when it appears (rounds). Off for pictures that are only redrawn. */
  readonly pop?: boolean;
  readonly className?: string;
}

/** Intrinsic size of the bundled files; the CSS size is 1em so each context keeps the font size it already set. */
const INTRINSIC = 192;

/**
 * A word picture: the bundled illustration, sized 1em square (the parent's font-size decides how big), with explicit
 * width and height so nothing shifts as it loads. If the file cannot load it falls back to the emoji, never a broken image.
 */
export function Picture({ emoji, alt = '', pop = true, className = '' }: Props) {
  const [failed, setFailed] = useState<string | null>(null);
  const cls = `pic ${pop ? 'pic--pop' : ''} ${className}`.trim();
  if (failed === emoji) {
    return <span className={`${cls} pic--emoji`} {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })}>{emoji}</span>;
  }
  // key: a new emoji is a new element, so the pop-in plays again for the next round.
  return <img key={emoji} className={cls} src={pictureSrc(emoji)} alt={alt} width={INTRINSIC} height={INTRINSIC} draggable={false} decoding="async" loading="eager"
    onError={() => setFailed(emoji)} />;
}

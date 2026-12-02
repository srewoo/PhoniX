import { graphemeName, splitHead, textParts } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import './GraphemeLabel.css';

const displayOf = (id: string): string => GRAPHEMES.get(id)?.display ?? id;

/** Accessible name for a grapheme shown alone, for aria-label attributes: a_e is "a, consonant, e". */
export const graphemeLabel = (id: string): string => graphemeName(displayOf(id));

/**
 * A split digraph drawn the way Build-a-Word links it: the vowel, a dotted gap box where a consonant goes, then e,
 * joined by the same cup-shaped arc. Screen readers hear "a, consonant, e".
 */
function SplitDigraph({ head }: { readonly head: string }) {
  return (
    <span className="split-wrap">
      <span className="split" aria-hidden="true">
        <span className="split__letter">{head}</span>
        <span className="split__gap" />
        <span className="split__letter">e</span>
        <span className="split__arc" />
      </span>
      <span className="visually-hidden">{graphemeName(`${head}_e`)}</span>
    </span>
  );
}

/** One grapheme shown alone (card, stone, option, basket): split digraphs get the linked drawing, others their display. */
export function Grapheme({ id }: { readonly id: string }) {
  const head = splitHead(displayOf(id));
  return head ? <SplitDigraph head={head} /> : <>{displayOf(id)}</>;
}

/** Text that may name split digraphs (unit titles, rules): each one is drawn, never shown as "a_e". */
export function RichText({ text }: { readonly text: string }) {
  return (
    <>
      {textParts(text).map((part, i) => (part.kind === 'split' ? <SplitDigraph key={i} head={part.head} /> : part.text))}
    </>
  );
}

import type { GraphemeCatalog } from '../model/types';

export interface DisplayToken {
  /** The word as written in the content, with its capital letter and punctuation ("Tip", "mud!"). */
  readonly shown: string;
  /** Lower-case letters only, for audio lookup and answer logic ("tip", "mud"). */
  readonly token: string;
}

/** Splits text into words that keep their original look; tokens match `tokenize` one to one. */
export function displayTokens(text: string): DisplayToken[] {
  return text
    .split(/\s+/)
    .map((shown) => ({ shown, token: shown.toLowerCase().replace(/[^a-z]/g, '') }))
    .filter((t) => t.token.length > 0);
}

export interface LetterCell {
  readonly text: string;
  /** Index of the grapheme this cell belongs to. */
  readonly grapheme: number;
  /** split-head / split-tail: the two letters of a split digraph (a_e), drawn linked across the consonant. */
  readonly part: 'whole' | 'split-head' | 'split-tail';
}

const SPLIT = /^([a-z])_e$/;

/**
 * Lays graphemes out letter-true: "like" (l, i_e, k) is l i k e with the i and e linked, never "l / i e / k".
 * A split digraph's e lands after the next grapheme; while that grapheme is missing, only the head shows.
 */
export function letterLayout(ids: readonly string[], catalog: GraphemeCatalog): LetterCell[] {
  const cells: LetterCell[] = [];
  let pendingTail: number | null = null;
  ids.forEach((id, i) => {
    const display = catalog.get(id)?.display ?? id;
    const split = SPLIT.exec(display);
    if (split) {
      cells.push({ text: split[1] as string, grapheme: i, part: 'split-head' });
      pendingTail = i;
      return;
    }
    cells.push({ text: display, grapheme: i, part: 'whole' });
    if (pendingTail !== null) {
      cells.push({ text: 'e', grapheme: pendingTail, part: 'split-tail' });
      pendingTail = null;
    }
  });
  return cells;
}

/** A split digraph as display ("a_e") or id ("u_e-oo"). */
const SPLIT_LABEL = /^([a-z])_e(?:-[a-z]+)?$/;
/** The same inside running text ("Play a_e", "Sort by a_e, i_e"). */
const SPLIT_IN_TEXT = /\b([a-z])_e(?:-[a-z]+)?\b/g;

/** The vowel of a split digraph ("a" for a_e), or null when the label is not one. */
export function splitHead(label: string): string | null {
  return SPLIT_LABEL.exec(label)?.[1] ?? null;
}

/** Spoken-friendly name for a grapheme shown alone: a_e is "a, consonant, e" (a gap for any consonant), never "a e". */
export function graphemeName(label: string): string {
  const head = splitHead(label);
  return head ? `${head}, consonant, e` : label;
}

export type TextPart = { readonly kind: 'text'; readonly text: string } | { readonly kind: 'split'; readonly head: string };

/** Splits running text so every split digraph (a_e, or a raw id like u_e-oo) can be drawn as vowel, gap, e. */
export function textParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let at = 0;
  for (const match of text.matchAll(SPLIT_IN_TEXT)) {
    const start = match.index ?? 0;
    if (start > at) parts.push({ kind: 'text', text: text.slice(at, start) });
    parts.push({ kind: 'split', head: match[1] as string });
    at = start + match[0].length;
  }
  if (at < text.length) parts.push({ kind: 'text', text: text.slice(at) });
  return parts;
}

/** Plain-text form where rich drawing is impossible (aria labels): "Play a_e" becomes "Play a-e". */
export const plainText = (text: string): string => text.replace(SPLIT_IN_TEXT, (_m, head: string) => `${head}-e`);

/** Spoken-friendly form for aria labels, matching what the drawing is named: "Play a_e" becomes "Play a, consonant, e". */
export const spokenText = (text: string): string => text.replace(SPLIT_IN_TEXT, (_m, head: string) => graphemeName(`${head}_e`));

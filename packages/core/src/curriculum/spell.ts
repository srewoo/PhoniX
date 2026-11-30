import type { Word } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';

const SPLIT = /^([a-z])_e$/;

function lookup(id: string, catalog: GraphemeCatalog) {
  const grapheme = catalog.get(id);
  if (!grapheme) throw new Error(`Unknown grapheme "${id}"`);
  return grapheme;
}

/** Rebuilds the written word from grapheme ids, handling split digraphs like a_e. */
export function spell(ids: readonly string[], catalog: GraphemeCatalog): string {
  let out = '';
  let pendingE: string | null = null;
  for (const id of ids) {
    const { display } = lookup(id, catalog);
    const split = SPLIT.exec(display);
    if (split) {
      if (pendingE) throw new Error(`Two split digraphs in a row near "${id}"`);
      out += split[1];
      pendingE = id;
      continue;
    }
    out += display;
    if (pendingE) {
      out += 'e';
      pendingE = null;
    }
  }
  if (pendingE) throw new Error(`Split digraph "${pendingE}" needs a following grapheme`);
  return out;
}

/** Rime key: grapheme ids from the last vowel grapheme to the end, joined by "+". */
export function rimeOf(word: Pick<Word, 'graphemes'>, catalog: GraphemeCatalog): string {
  const ids = word.graphemes;
  let start = 0;
  ids.forEach((id, i) => {
    if (lookup(id, catalog).kind === 'vowel') start = i;
  });
  return ids.slice(start).join('+');
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

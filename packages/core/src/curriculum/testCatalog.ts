import type { Grapheme, GraphemeCatalog } from '../model/types';

const g = (id: string, display: string, kind: Grapheme['kind'] = 'consonant'): [string, Grapheme] => [
  id,
  { id, display, kind, phoneme: id },
];

/** Plain fixture catalog for unit tests. Not exported from the package barrel. */
export const TEST_CATALOG: GraphemeCatalog = new Map([
  g('c', 'c'), g('k', 'k'), g('t', 't'), g('p', 'p'), g('sh', 'sh'), g('th', 'th'), g('pp', 'pp'), g('tt', 'tt'), g('ee', 'ee', 'vowel'),
  g('a', 'a', 'vowel'), g('i', 'i', 'vowel'), g('e', 'e', 'vowel'),
  g('a_e', 'a_e', 'vowel'), g('e_e', 'e_e', 'vowel'), g('s', 's'),
  ['un', { id: 'un', display: 'un', kind: 'morpheme', phoneme: null, say: 'un' }],
]);

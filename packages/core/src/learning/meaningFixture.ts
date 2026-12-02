import type { Unit } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';
import { TEST_CATALOG } from '../curriculum/testCatalog';
import type { MeaningTable } from './meaning';

/** Fixtures for the morphology meaning round tests. Not exported from the package barrel. */
export const MEANINGS: MeaningTable = {
  affixes: new Map([
    ['un', { affix: 'un', before: 'instruction.meaning-not', takes: ['adjective', 'verb'] }],
    ['re', { affix: 're', after: 'instruction.meaning-again', takes: ['verb'] }],
    ['suf-ly', { affix: 'suf-ly', before: 'instruction.meaning-in-a', after: 'instruction.meaning-way', takes: ['adjective'] }],
    ['dis', { affix: 'dis', before: 'instruction.meaning-not', takes: ['verb'] }],
  ]),
  texts: { 'instruction.meaning-not': 'not', 'instruction.meaning-again': 'again', 'instruction.meaning-in-a': 'in a', 'instruction.meaning-way': 'way' },
};

export const CATALOG: GraphemeCatalog = new Map([...TEST_CATALOG,
  ['re', { id: 're', display: 're', kind: 'morpheme', phoneme: null, say: 're' }],
  ['dis', { id: 'dis', display: 'dis', kind: 'morpheme', phoneme: null, say: 'dis' }],
  ['suf-ly', { id: 'suf-ly', display: 'ly', kind: 'morpheme', phoneme: null, say: 'ly' }],
]);

export const w = (text: string, graphemes: string[], from: string) => ({ text, graphemes, from });
export const UNIT: Unit = {
  id: 'w7-u02', title: 'un re', focus: ['un', 're'], nonsense: [], heartWords: [], sentences: [],
  games: ['magic-wand', 'sorting-baskets'],
  words: [w('untie', ['un', 't', 'i', 'e'], 'tie'), w('unsap', ['un', 's', 'a', 'p'], 'sap'), w('retap', ['re', 't', 'a', 'p'], 'tap'),
    w('repat', ['re', 'p', 'a', 't'], 'pat'), w('unpat', ['un', 'p', 'a', 't'], 'pat'), w('resit', ['re', 's', 'i', 't'], 'sit')],
  meanings: ['untie', 'unsap', 'retap', 'repat', 'unpat'],
};

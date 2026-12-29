import type { AffixMeaning, MeaningTable } from '@phonix/core';
import { INSTRUCTIONS } from './instructions';

/**
 * What each taught affix means, for the morphology meaning round (spec section 4, World 7). Each phrase is the base word
 * with a short spoken + written frame: un is "not ___", re is "___ again". ing and ed carry tense, not a meaning a
 * picture-free phrase can show honestly, so their units keep their games without a meaning round.
 */
const ROWS: readonly AffixMeaning[] = [
  // un + verb means undo (unlock), not "not", so un is only used with adjectives here.
  { affix: 'un', before: 'instruction.meaning-not', takes: ['adjective'], withBase: true },
  { affix: 'dis', before: 'instruction.meaning-not', takes: ['verb'] },
  { affix: 're', after: 'instruction.meaning-again', takes: ['verb'], withBase: true },
  { affix: 'pre', after: 'instruction.meaning-before', takes: ['verb'] },
  // Plurals: the honest contrast is the base word itself, "cat" against "more than one cat".
  { affix: 'suf-s', before: 'instruction.meaning-more-than-one', takes: ['noun'], withBase: true },
  { affix: 'suf-es', before: 'instruction.meaning-more-than-one', takes: ['noun'], withBase: true },
  { affix: 'suf-er', before: 'instruction.meaning-more', takes: ['adjective'] },
  { affix: 'suf-est', before: 'instruction.meaning-the-most', takes: ['adjective'] },
  { affix: 'suf-ly', before: 'instruction.meaning-in-a', after: 'instruction.meaning-way', takes: ['adjective'] },
  { affix: 'suf-ful', before: 'instruction.meaning-full-of', takes: ['noun'] },
  { affix: 'suf-ness', before: 'instruction.meaning-being', takes: ['adjective'] },
  { affix: 'suf-er-who', before: 'instruction.meaning-someone-who-can', takes: ['verb'], withBase: true },
  { affix: 'mis', after: 'instruction.meaning-the-wrong-way', takes: ['verb'], withBase: true },
  { affix: 'suf-less', before: 'instruction.meaning-without', takes: ['noun'] },
];

export const AFFIX_MEANINGS: MeaningTable = {
  affixes: new Map(ROWS.map((r) => [r.affix, r])),
  texts: INSTRUCTIONS,
};

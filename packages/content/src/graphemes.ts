import type { Grapheme, GraphemeCatalog, GraphemeKind } from '@phonix/core';

type Row = [id: string, display: string, kind: GraphemeKind, phoneme: string];
const C = 'consonant' as const;
const V = 'vowel' as const;

const SOUNDS: readonly Row[] = [
  ['s', 's', C, 's'], ['a', 'a', V, 'ae'], ['t', 't', C, 't'], ['p', 'p', C, 'p'], ['i', 'i', V, 'ih'],
  ['n', 'n', C, 'n'], ['m', 'm', C, 'm'], ['d', 'd', C, 'd'], ['g', 'g', C, 'g'], ['o', 'o', V, 'o'],
  ['c', 'c', C, 'k'], ['k', 'k', C, 'k'], ['ck', 'ck', C, 'k'], ['e', 'e', V, 'eh'], ['u', 'u', V, 'uh'],
  ['r', 'r', C, 'r'], ['h', 'h', C, 'h'], ['b', 'b', C, 'b'], ['f', 'f', C, 'f'], ['ff', 'ff', C, 'f'],
  ['l', 'l', C, 'l'], ['ll', 'll', C, 'l'], ['ss', 'ss', C, 's'], ['j', 'j', C, 'j'], ['v', 'v', C, 'v'],
  ['w', 'w', C, 'w'], ['x', 'x', C, 'ks'], ['y', 'y', C, 'y'], ['z', 'z', C, 'z'], ['zz', 'zz', C, 'z'],
  ['qu', 'qu', C, 'kw'], ['sh', 'sh', C, 'sh'], ['ch', 'ch', C, 'ch'], ['th', 'th', C, 'th'],
  ['th-v', 'th', C, 'dh'], ['ng', 'ng', C, 'ng'],
  ['a_e', 'a_e', V, 'ay'], ['i_e', 'i_e', V, 'igh'], ['o_e', 'o_e', V, 'oa'], ['u_e', 'u_e', V, 'yoo'],
  ['u_e-oo', 'u_e', V, 'oo'], ['e_e', 'e_e', V, 'ee'], ['e-open', 'e', V, 'ee'], ['o-open', 'o', V, 'oa'], ['i-open', 'i', V, 'igh'],
  ['a-open', 'a', V, 'ay'],
  ['ai', 'ai', V, 'ay'], ['ay', 'ay', V, 'ay'], ['ee', 'ee', V, 'ee'], ['ea', 'ea', V, 'ee'],
  ['oa', 'oa', V, 'oa'], ['ow-o', 'ow', V, 'oa'], ['igh', 'igh', V, 'igh'], ['ie', 'ie', V, 'igh'],
  ['y-igh', 'y', V, 'igh'], ['oo', 'oo', V, 'oo'], ['oo-s', 'oo', V, 'oo-s'], ['ew', 'ew', V, 'oo'],
  ['ue', 'ue', V, 'oo'], ['ar', 'ar', V, 'ar'], ['or', 'or', V, 'or'], ['ur', 'ur', V, 'er'],
  ['er', 'er', V, 'er'], ['ir', 'ir', V, 'er'], ['ou', 'ou', V, 'ow'], ['ow', 'ow', V, 'ow'],
  ['oi', 'oi', V, 'oi'], ['oy', 'oy', V, 'oi'], ['air', 'air', V, 'air'], ['are', 'are', V, 'air'],
  ['ear', 'ear', V, 'ear'],
  ['c-s', 'c', C, 's'], ['g-j', 'g', C, 'j'], ['ph', 'ph', C, 'f'], ['wr', 'wr', C, 'r'], ['kn', 'kn', C, 'n'],
  ['tch', 'tch', C, 'ch'], ['dge', 'dge', C, 'j'], ['au', 'au', V, 'aw'], ['aw', 'aw', V, 'aw'],
  ['le', 'le', V, 'schwa'], ['a-schwa', 'a', V, 'schwa'], ['eigh', 'eigh', V, 'ay'], ['ey', 'ey', V, 'ay'],
  ['y-ee', 'y', V, 'ee'], ['ie-ee', 'ie', V, 'ee'],
  // Appended with the curriculum extension: wh, n before k, quiet letters, soft endings and the advanced spellings.
  ['wh', 'wh', C, 'w'], ['n-ng', 'n', C, 'ng'], ['a-aw', 'a', V, 'aw'], ['mb', 'mb', C, 'm'], ['gn', 'gn', C, 'n'],
  ['ea-eh', 'ea', V, 'eh'], ['s-z', 's', C, 'z'], ['ce', 'ce', C, 's'], ['ge', 'ge', C, 'j'], ['ve', 've', C, 'v'],
  ['ch-k', 'ch', C, 'k'], ['o-uh', 'o', V, 'uh'], ['ear-er', 'ear', V, 'er'], ['or-er', 'or', V, 'er'],
  ['a-o', 'a', V, 'o'], ['y-ih', 'y', V, 'ih'], ['ough-aw', 'ough', V, 'aw'], ['augh-aw', 'augh', V, 'aw'],
  ['st-s', 'st', C, 's'], ['mn', 'mn', C, 'm'],
  ['bb', 'bb', C, 'b'], ['dd', 'dd', C, 'd'], ['gg', 'gg', C, 'g'], ['mm', 'mm', C, 'm'],
  ['nn', 'nn', C, 'n'], ['pp', 'pp', C, 'p'], ['rr', 'rr', C, 'r'], ['tt', 'tt', C, 't'],
];

/** `say` is given where the ending is not spoken as it is spelled (tion is "shun"). */
const MORPHEMES: readonly [id: string, display: string, say?: string][] = [
  ['un', 'un'], ['re', 're'], ['pre', 'pre'], ['dis', 'dis'], ['suf-s', 's'], ['suf-es', 'es'],
  ['suf-ing', 'ing'], ['suf-ed', 'ed'], ['suf-er', 'er'], ['suf-est', 'est'], ['suf-ly', 'ly'],
  ['suf-ful', 'ful'], ['suf-less', 'less'],
  ['suf-ness', 'ness'], ['suf-ment', 'ment'], ['suf-er-who', 'er'], ['suf-able', 'able'], ['mis', 'mis'], ['sub', 'sub'],
  ['ture', 'ture', 'chur'], ['tion', 'tion', 'shun'], ['ssion', 'ssion', 'shun'], ['ous', 'ous', 'us'],
];

const all: Grapheme[] = [
  ...SOUNDS.map(([id, display, kind, phoneme]) => ({ id, display, kind, phoneme })),
  ...MORPHEMES.map(([id, display, say]) => ({ id, display, kind: 'morpheme' as const, phoneme: null, say: say ?? display })),
];

export const GRAPHEMES: GraphemeCatalog = new Map(all.map((g) => [g.id, g]));

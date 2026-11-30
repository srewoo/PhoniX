import type { Phoneme } from '@phonix/core';

type Row = [id: string, ipaUs: string, ipaUk: string, phonUs: string, phonUk: string, example: string];

const ROWS: readonly Row[] = [
  ['s', 's', 's', 's', 's', 'sun'], ['ae', 'æ', 'æ', '1AE', '1AE', 'apple'], ['t', 't', 't', 't', 't', 'tap'],
  ['p', 'p', 'p', 'p', 'p', 'pig'], ['ih', 'ɪ', 'ɪ', '1IH', '1IH', 'insect'], ['n', 'n', 'n', 'n', 'n', 'net'],
  ['m', 'm', 'm', 'm', 'm', 'map'], ['d', 'd', 'd', 'd', 'd', 'dog'], ['g', 'ɡ', 'ɡ', 'g', 'g', 'goat'],
  ['o', 'ɑ', 'ɒ', '1AA', '1AA', 'octopus'], ['k', 'k', 'k', 'k', 'k', 'kite'], ['eh', 'ɛ', 'e', '1EH', '1EH', 'egg'],
  ['uh', 'ʌ', 'ʌ', '1UX', '1UX', 'umbrella'], ['r', 'ɹ', 'ɹ', 'r', 'r', 'rabbit'], ['h', 'h', 'h', 'h', 'h', 'hat'],
  ['b', 'b', 'b', 'b', 'b', 'bat'], ['f', 'f', 'f', 'f', 'f', 'fish'], ['l', 'l', 'l', 'l', 'l', 'leg'],
  ['j', 'dʒ', 'dʒ', 'J', 'J', 'jam'], ['v', 'v', 'v', 'v', 'v', 'van'], ['w', 'w', 'w', 'w', 'w', 'web'],
  ['ks', 'ks', 'ks', 'ks', 'ks', 'box'], ['y', 'j', 'j', 'y', 'y', 'yak'], ['z', 'z', 'z', 'z', 'z', 'zip'],
  ['kw', 'kw', 'kw', 'kw', 'kw', 'queen'], ['ch', 'tʃ', 'tʃ', 'C', 'C', 'chip'], ['sh', 'ʃ', 'ʃ', 'S', 'S', 'ship'],
  ['th', 'θ', 'θ', 'T', 'T', 'thin'], ['dh', 'ð', 'ð', 'D', 'D', 'this'], ['ng', 'ŋ', 'ŋ', 'N', 'N', 'ring'],
  ['zh', 'ʒ', 'ʒ', 'Z', 'Z', 'treasure'], ['ay', 'eɪ', 'eɪ', '1EY', '1EY', 'rain'], ['ee', 'iː', 'iː', '1IY', '1IY', 'tree'],
  ['igh', 'aɪ', 'aɪ', '1AY', '1AY', 'night'], ['oa', 'oʊ', 'əʊ', '1OW', '1OW', 'boat'], ['oo', 'uː', 'uː', '1UW', '1UW', 'moon'],
  ['oo-s', 'ʊ', 'ʊ', '1UH', '1UH', 'book'], ['yoo', 'juː', 'juː', 'y1UW', 'y1UW', 'cube'], ['ar', 'ɑɹ', 'ɑː', '1AAr', '1AA', 'star'],
  ['or', 'ɔɹ', 'ɔː', '1AOr', '1AO', 'fork'], ['er', 'ɝ', 'ɜː', '1UXr', '1UX', 'bird'], ['ow', 'aʊ', 'aʊ', '1AW', '1AW', 'cow'],
  ['oi', 'ɔɪ', 'ɔɪ', '1OY', '1OY', 'coin'], ['air', 'ɛɹ', 'eə', '1EHr', '1EHAX', 'chair'], ['ear', 'ɪɹ', 'ɪə', '1IHr', '1IHAX', 'ear'],
  ['schwa', 'ə', 'ə', 'AX', 'AX', 'about'], ['aw', 'ɔ', 'ɔː', '1AO', '1AO', 'saw'],
];

export const PHONEMES: readonly Phoneme[] = ROWS.map(([id, ipaUs, ipaUk, phonUs, phonUk, example]) => ({
  id, ipa: { us: ipaUs, uk: ipaUk }, phon: { us: phonUs, uk: phonUk }, example,
}));

export const PHONEME_BY_ID: ReadonlyMap<string, Phoneme> = new Map(PHONEMES.map((p) => [p.id, p]));

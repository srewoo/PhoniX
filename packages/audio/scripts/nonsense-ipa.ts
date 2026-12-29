import type { Accent } from '@phonix/core';
import { GRAPHEMES, PHONEME_BY_ID } from '@phonix/content';

/** Kokoro writes diphthongs and affricates as one symbol. */
const KOKORO: readonly (readonly [string, string])[] = [
  ['eɪ', 'A'], ['aɪ', 'I'], ['aʊ', 'W'], ['ɔɪ', 'Y'], ['oʊ', 'O'], ['əʊ', 'Q'], ['dʒ', 'ʤ'], ['tʃ', 'ʧ'], ['ɝ', 'ɜɹ'],
];
/** Word endings that are not a single phoneme. */
const ENDINGS: Readonly<Record<string, Readonly<Record<Accent, string>>>> = {
  ture: { us: 'ʧəɹ', uk: 'ʧə' }, tion: { us: 'ʃən', uk: 'ʃən' }, ssion: { us: 'ʃən', uk: 'ʃən' }, ous: { us: 'əs', uk: 'əs' },
  'suf-able': { us: 'əbᵊl', uk: 'əbᵊl' }, 'suf-er-who': { us: 'əɹ', uk: 'ə' }, 'suf-ed': { us: 'd', uk: 'd' }, 'suf-ing': { us: 'ɪŋ', uk: 'ɪŋ' },
  le: { us: 'ᵊl', uk: 'ᵊl' },
};

/**
 * How a made-up word is said, in Kokoro's phoneme alphabet, from its graphemes. A text-to-speech guesser would read
 * "voatable" however it likes; the curriculum already knows which sound each spelling makes. The first vowel is stressed.
 */
export function nonsenseIpa(graphemes: readonly string[], accent: Accent): string {
  let stressed = false;
  return graphemes.map((id) => {
    const ending = ENDINGS[id];
    if (ending) return ending[accent];
    const grapheme = GRAPHEMES.get(id);
    const phoneme = grapheme?.phoneme ? PHONEME_BY_ID.get(grapheme.phoneme) : undefined;
    if (!grapheme || !phoneme) throw new Error(`No sound for grapheme "${id}"`);
    const ipa = KOKORO.reduce((text, [from, to]) => text.replaceAll(from, to), phoneme.ipa[accent]);
    if (grapheme.kind !== 'vowel' || stressed) return ipa;
    stressed = true;
    return `ˈ${ipa}`;
  }).join('');
}

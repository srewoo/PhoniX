export const LEVELS = ['basic', 'intermediate', 'advanced'] as const;
export type Level = (typeof LEVELS)[number];
export type Accent = 'us' | 'uk';
export const ACCENTS: readonly Accent[] = ['us', 'uk'];

export interface Phoneme {
  readonly id: string;
  readonly ipa: { readonly us: string; readonly uk: string };
  /** Apple speech phoneme input used only to render draft audio. */
  readonly phon: { readonly us: string; readonly uk: string };
  readonly example: string;
}

export type GraphemeKind = 'vowel' | 'consonant' | 'morpheme';

export interface Grapheme {
  readonly id: string;
  readonly display: string;
  readonly kind: GraphemeKind;
  /** Phoneme id, or null for morphemes (which use `say`). */
  readonly phoneme: string | null;
  readonly say?: string;
}

export type GraphemeCatalog = ReadonlyMap<string, Grapheme>;

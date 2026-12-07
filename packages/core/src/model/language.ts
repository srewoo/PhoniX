/** Teaching languages. English is the only one with content today; see docs/adding-a-language.md to add another. */
export const LANGUAGE_IDS = ['en'] as const;
export type Language = (typeof LANGUAGE_IDS)[number];
export const DEFAULT_LANGUAGE: Language = 'en';

export interface AccentInfo {
  /** Short id: English uses 'us' and 'uk' (also the audio folder names); another language picks its own, e.g. 'mx'. */
  readonly id: string;
  readonly label: string;
  /** BCP-47 tag, used for speech synthesis fallbacks and the html lang attribute. */
  readonly tag: string;
}

export interface LanguageInfo {
  readonly id: Language;
  /** Name shown in the grown-ups area, in the language itself so a parent can find it. */
  readonly name: string;
  /** First entry is the default accent. */
  readonly accents: readonly AccentInfo[];
}

export type LanguageRegistry = readonly LanguageInfo[];

export const LANGUAGES: LanguageRegistry = [
  { id: 'en', name: 'English', accents: [{ id: 'us', label: 'US English', tag: 'en-US' }, { id: 'uk', label: 'UK English', tag: 'en-GB' }] },
];

export const languageInfo = (language: Language, registry: LanguageRegistry = LANGUAGES): LanguageInfo | undefined =>
  registry.find((l) => l.id === language);

/** BCP-47 tag for a language and accent; an unknown accent falls back to the language's default accent, an unknown language to undefined. */
export function localeTag(language: Language, accent: string, registry: LanguageRegistry = LANGUAGES): string | undefined {
  const info = languageInfo(language, registry);
  return (info?.accents.find((a) => a.id === accent) ?? info?.accents[0])?.tag;
}

/** True when a grown-up has a real choice of teaching language (so the setting is worth showing). */
export const hasLanguageChoice = (registry: LanguageRegistry = LANGUAGES): boolean => registry.length > 1;

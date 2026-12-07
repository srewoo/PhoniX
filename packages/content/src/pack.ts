import type { GraphemeCatalog, Language, Phoneme, World } from '@phonix/core';
import { DEFAULT_LANGUAGE } from '@phonix/core';
import type { HeartWord } from './heartWords';
import type { RuleStory } from './stories';
import type { SoundTip } from './tips';

/** Everything a teaching language supplies. A pack is plain data: the lesson engine in core is language-neutral. */
export interface ContentPack {
  readonly language: Language;
  readonly worlds: readonly World[];
  readonly graphemes: GraphemeCatalog;
  readonly phonemes: readonly Phoneme[];
  /** Spoken and shown instructions, keyed `instruction.*`. */
  readonly instructions: Readonly<Record<string, string>>;
  readonly praise: readonly string[];
  readonly heartWords: Readonly<Record<string, HeartWord>>;
  readonly soundTips: readonly SoundTip[];
  readonly ruleStories: readonly RuleStory[];
}

const PACKS = new Map<Language, ContentPack>();

/** Registers a pack (the English one registers itself in index.ts). */
export const registerPack = (pack: ContentPack): void => { PACKS.set(pack.language, pack); };

/** The pack for a language; an unknown or absent language gets English, so old saved data keeps working. */
export function contentFor(language: Language = DEFAULT_LANGUAGE): ContentPack {
  const pack = PACKS.get(language) ?? PACKS.get(DEFAULT_LANGUAGE);
  if (!pack) throw new Error('No content pack registered');
  return pack;
}

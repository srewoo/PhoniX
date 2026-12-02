import { z } from 'zod';
import { GAME_IDS } from './games';
import { LEVELS } from './types';

const lowerWord = z.string().regex(/^[a-z]+$/, 'lowercase letters only');

export const WordSchema = z
  .object({
    text: lowerWord,
    graphemes: z.array(z.string().min(1)).min(1),
    /** Interim picture (a single emoji) until illustrations exist. */
    picture: z.string().min(1).max(8).optional(),
    syllables: z.array(z.string().min(1)).min(2).optional(),
    /** Magic Wand: the word before the change, e.g. "cap" for "cape". */
    from: lowerWord.optional(),
    /** Magic Wand: label on the wand, e.g. "e" or "ing". */
    wand: z.string().min(1).max(6).optional(),
    /** Clap the beats (Listening Land): how many beats the spoken word has, when `syllables` does not say (sun is 1). */
    beats: z.number().int().min(1).max(4).optional(),
  })
  .strict();

export const SentenceSchema = z
  .object({
    text: z.string().min(2).max(120),
    gap: z.number().int().min(0).optional(),
    /** Sentence Train: two taught words that cannot fill the gap (checked by the validator). */
    distractors: z.array(lowerWord).length(2).optional(),
  })
  .strict();

/**
 * Listening Land units teach by ear only: no letters are shown and nothing is taught, so `focus` is empty.
 * rhyme: groups of pictured words that rhyme (every word is one of the unit's words). spy: the first sounds asked about
 * (consonant grapheme ids, chosen because they are easy to hear, not because they were taught).
 */
export const ListenSchema = z
  .object({
    kind: z.enum(['rhyme', 'beats', 'blend', 'spy']),
    rhymes: z.array(z.array(lowerWord).min(2)).optional(),
    sounds: z.array(z.string().min(1)).optional(),
  })
  .strict();

export const UnitSchema = z
  .object({
    id: z.string().regex(/^w[0-8]-u\d{2}$/),
    title: z.string().min(2).max(40),
    focus: z.array(z.string().min(1)),
    rule: z.string().min(4).max(120).optional(),
    words: z.array(WordSchema).min(6),
    nonsense: z.array(WordSchema).default([]),
    heartWords: z.array(lowerWord).default([]),
    sentences: z.array(SentenceSchema).default([]),
    games: z.tuple([z.enum(GAME_IDS), z.enum(GAME_IDS)]),
    /** Meaning round (prefix/suffix units): words of this unit built from a taught base + the unit's affix. */
    meanings: z.array(lowerWord).optional(),
    uk: z.object({ words: z.array(WordSchema).min(6) }).strict().optional(),
    /** Present only on Listening Land (world 0) units. */
    listen: ListenSchema.optional(),
  })
  .strict();

export const StorybookSchema = z
  .object({
    title: z.string().min(2).max(40),
    pages: z
      .array(z.object({ text: z.string().min(2).max(140), picture: z.string().min(1).max(8).optional() }).strict())
      .min(6),
  })
  .strict();

export const WorldSchema = z
  .object({
    id: z.number().int().min(0).max(8),
    slug: z.string().regex(/^[a-z-]+$/),
    title: z.string().min(2).max(40),
    level: z.enum(LEVELS),
    units: z.array(UnitSchema).min(1),
    /** Listening Land has no storybook (nothing is read there). */
    storybook: StorybookSchema.optional(),
  })
  .strict();

export type Listen = z.output<typeof ListenSchema>;
export type Word = z.output<typeof WordSchema>;
export type Sentence = z.output<typeof SentenceSchema>;
export type Unit = z.output<typeof UnitSchema>;
export type Storybook = z.output<typeof StorybookSchema>;
export type World = z.output<typeof WorldSchema>;

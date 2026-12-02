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

export const UnitSchema = z
  .object({
    id: z.string().regex(/^w[1-8]-u\d{2}$/),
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
    id: z.number().int().min(1).max(8),
    slug: z.string().regex(/^[a-z-]+$/),
    title: z.string().min(2).max(40),
    level: z.enum(LEVELS),
    units: z.array(UnitSchema).min(1),
    storybook: StorybookSchema,
  })
  .strict();

export type Word = z.output<typeof WordSchema>;
export type Sentence = z.output<typeof SentenceSchema>;
export type Unit = z.output<typeof UnitSchema>;
export type Storybook = z.output<typeof StorybookSchema>;
export type World = z.output<typeof WorldSchema>;

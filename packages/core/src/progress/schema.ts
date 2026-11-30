import { z } from 'zod';
import { GAME_IDS } from '../model/games';
import { LEVELS } from '../model/types';

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const OWL_COLOURS = ['peach', 'butter', 'mint', 'coral'] as const;

export const HouseholdSchema = z.object({
  accent: z.enum(['us', 'uk']),
  dailyGoal: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  sessionMinutes: z.number().int().min(5).max(120).nullable(),
  musicVolume: z.number().min(0).max(1),
  sfxVolume: z.number().min(0).max(1),
}).strict();

export const ProfileSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().max(20),
  owlColour: z.enum(OWL_COLOURS),
  level: z.enum(LEVELS),
  createdAt: isoDay,
}).strict();

const SrsItemSchema = z.object({
  itemId: z.string().min(1),
  box: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  dueOn: isoDay,
}).strict();

export const ProgressSchema = z.object({
  schemaVersion: z.literal(1),
  profileId: z.string().min(1),
  unitResults: z.record(z.string(), z.object({
    bestStars: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    attempts: z.number().int().min(1),
    masteredOn: isoDay.nullable(),
  }).strict()),
  srs: z.record(z.string(), SrsItemSchema),
  playDays: z.array(isoDay),
  lessonsByDay: z.record(z.string(), z.number().int().min(0)),
  minutesByDay: z.record(z.string(), z.number().min(0)),
  stickers: z.array(z.string()),
  owlItems: z.array(z.string()),
  equipped: z.array(z.string()),
  badges: z.array(z.string()),
  wordsRead: z.number().int().min(0),
  gamesPlayed: z.array(z.enum(GAME_IDS)),
  memoryPlayedOn: isoDay.nullable(),
}).strict();

export type Household = z.output<typeof HouseholdSchema>;
export type Profile = z.output<typeof ProfileSchema>;
export type ProfileProgress = z.output<typeof ProgressSchema>;

export const defaultHousehold = (): Household => ({
  accent: 'us', dailyGoal: 1, sessionMinutes: null, musicVolume: 0.3, sfxVolume: 0.7,
});

export const emptyProgress = (profileId: string): ProfileProgress => ({
  schemaVersion: 1, profileId, unitResults: {}, srs: {}, playDays: [], lessonsByDay: {}, minutesByDay: {},
  stickers: [], owlItems: [], equipped: [], badges: [], wordsRead: 0, gamesPlayed: [], memoryPlayedOn: null,
});

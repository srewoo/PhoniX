import { z } from 'zod';
import { GAME_IDS } from '../model/games';
import { LEVELS } from '../model/types';
import { LANGUAGE_IDS } from '../model/language';

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const OWL_COLOURS = ['peach', 'butter', 'mint', 'coral'] as const;

export const HouseholdSchema = z.object({
  accent: z.enum(['us', 'uk']),
  dailyGoal: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  sessionMinutes: z.number().int().min(5).max(120).nullable(),
  musicVolume: z.number().min(0).max(1),
  sfxVolume: z.number().min(0).max(1),
  /** Teaching language. Only 'en' has content today; absent = 'en' (saves made before languages existed). */
  language: z.enum(LANGUAGE_IDS).optional(),
  /** Day a grown-up last saved a backup file. Absent = never. */
  lastBackupOn: isoDay.optional(),
}).strict();

export const ProfileSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().max(20),
  owlColour: z.enum(OWL_COLOURS),
  level: z.enum(LEVELS),
  createdAt: isoDay,
  /** Short lessons on/off. Absent = follow the level (on for Basic); see `shortLessonsOn`. */
  shortLessons: z.boolean().optional(),
  /** "I sit with my child": the grown-up marks sounds the child says. Absent = off. */
  grownUpListening: z.boolean().optional(),
  /**
   * A new Basic explorer starts in Listening Land: World 1 stays locked until Listening Land is finished or skipped ("Skip to
   * letters" sets this false). Absent (every profile made before Listening Land) = World 1 is open, nobody is sent back.
   */
  listeningFirst: z.boolean().optional(),
  /** Look and wording: 'calm' is the plainer theme for older children (9-12). Absent = 'playful'. */
  theme: z.enum(['playful', 'calm']).optional(),
  /**
   * Opt-in "read it aloud" check with the microphone, on-device speech recognition only (never a cloud service). A grown-up
   * turns it on per explorer. Absent = off.
   */
  micCheck: z.boolean().optional(),
  /** Lesson a grown-up picked for this explorer to play next. Cleared once it is played. Absent = follow the map. */
  assignedUnit: z.string().max(20).optional(),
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
    /** Score of the latest check (first try per question). Absent in saves made before it was kept. */
    lastScore: z.object({ correct: z.number().int().min(0), total: z.number().int().min(1) }).strict().optional(),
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
  /** Sounds a grown-up asked to try again, by grapheme id (local only; not scored). Absent in older saves. */
  practise: z.record(z.string(), z.object({ count: z.number().int().min(1), lastAt: z.number().min(0) }).strict()).optional(),
  /**
   * Words read aloud to the on-device microphone check, by word: tries and how many the recogniser heard as the word.
   * Never audio, only counts. Absent when the check was never used.
   */
  spoken: z.record(z.string(), z.object({ tries: z.number().int().min(1), heard: z.number().int().min(0), lastAt: z.number().min(0) }).strict()).optional(),
}).strict();

/** Short lessons: the grown-up's choice if they made one, else on for Basic children only (no stored migration needed). */
/** The 'calm' theme: the grown-up's choice if made, else calm for Advanced explorers only. */
export const themeOf = (p: Pick<Profile, 'level' | 'theme'>): 'playful' | 'calm' => p.theme ?? (p.level === 'advanced' ? 'calm' : 'playful');

export const shortLessonsOn = (p: Pick<Profile, 'level' | 'shortLessons'>): boolean => p.shortLessons ?? p.level === 'basic';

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

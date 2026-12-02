import { z } from 'zod';
import type { PickRound } from './rounds';
import { buildCheck, buildMeaning, buildWarmup, CHECK_SIZE, type ItemInput } from './lessonItems';
import { pickSpeedSounds } from './speed';
import { pickHuntRounds, type HuntRound } from './hunt';

export { CHECK_SIZE, type ItemInput };

/**
 * speed: quick-fire review of sounds learned so far, not scored (skipped when the lesson has `speed` empty or absent).
 * hunt: "Does it start with ...?", right after meet; unscored practice, skipped when the lesson has none (older saves, units with no
 * pictured consonant words, check-only redos).
 * meaning: the morphology meaning round, only in prefix/suffix units (skipped when the lesson has none).
 */
export type LessonStep = 'speed' | 'warmup' | 'meet' | 'hunt' | 'game1' | 'game2' | 'meaning' | 'check' | 'reward';
const ORDER: readonly LessonStep[] = ['speed', 'warmup', 'meet', 'hunt', 'game1', 'game2', 'meaning', 'check', 'reward'];

export interface AnswerEntry {
  readonly step: LessonStep;
  readonly itemId: string;
  readonly correct: boolean;
}

export interface LessonState {
  readonly unitId: string;
  readonly step: LessonStep;
  /** Grapheme ids for the speed-sounds step, in the order shown. Lessons saved before it existed have none. */
  readonly speed?: readonly string[];
  readonly warmup: readonly PickRound[];
  /** Rounds for the sound-hunt step (not scored, not logged). Lessons saved before it existed have none. */
  readonly hunt?: readonly HuntRound[];
  readonly meaning: readonly PickRound[];
  readonly check: readonly PickRound[];
  readonly log: readonly AnswerEntry[];
  readonly startedAt: number;
  /** Log index where the current check run began: a restarted check is scored from here (earlier answers still feed review). */
  readonly checkFrom?: number;
  /** Bumped each time the check restarts, so the screen starts again from the first question. */
  readonly checkRun?: number;
  /** A redo of just the check, started from the reward screen; never resumed as a whole lesson. */
  readonly checkOnly?: boolean;
  /**
   * A short lesson (for the youngest children), fixed when the lesson is made so it keeps its shape if the setting changes
   * mid-lesson: speed sounds are one pass with no "which sound is missing" finale, the hunt has at most SHORT_HUNT_MAX
   * rounds, and only the first game is played. Meet, meaning and the five-question check are unchanged. Absent = full lesson.
   */
  readonly short?: boolean;
  /**
   * A Listening Land lesson (world 0): intro, one listening game, then a check of that game. There is no speed, warm-up, hunt,
   * meaning or second game. The game builds its own rounds from the lesson seed (as every game does), so the check is not
   * stored here; `checkSize` is how many questions it has, so the score has a total.
   */
  readonly listen?: { readonly checkSize: number };
}

/** Most hunt rounds in a short lesson. */
export const SHORT_HUNT_MAX = 4;

export interface CreateLessonInput extends ItemInput {
  readonly dueItemIds: readonly string[];
  readonly now: number;
  /** Focus of each unit the child has completed, most recent first: feeds the speed-sounds step. */
  readonly completedFocus?: readonly (readonly string[])[];
  /** Build a short lesson (see `LessonState.short`). */
  readonly short?: boolean;
}

/** Listening Land: starts at the owl's intro, then the game, then the check (see `LessonState.listen`). */
function createListeningLesson(input: CreateLessonInput): LessonState {
  return {
    unitId: input.unit.id, step: 'meet', speed: [], warmup: [], hunt: [], meaning: [], check: [], log: [], startedAt: input.now,
    listen: { checkSize: CHECK_SIZE }, ...(input.short ? { short: true } : {}),
  };
}

export function createLesson(input: CreateLessonInput): LessonState {
  if (input.unit.listen) return createListeningLesson(input);
  const warmup = buildWarmup(input.dueItemIds, input);
  const meaning = buildMeaning(input);
  const check = buildCheck(input, meaning.check);
  // Picked last so it never changes the rounds the shared rng builds above.
  const speed = pickSpeedSounds({ currentFocus: input.unit.focus, completedFocus: input.completedFocus ?? [], catalog: input.catalog, rng: input.rng });
  const hunt = pickHuntRounds({ unit: input.unit, catalog: input.catalog, pictures: input.pictures, wordBank: input.wordBank, pictureBank: input.pictureBank, pictureAlts: input.pictureAlts, rng: input.rng, ...(input.short ? { max: SHORT_HUNT_MAX } : {}) });
  return {
    unitId: input.unit.id,
    step: speed.length > 0 ? 'speed' : warmup.length > 0 ? 'warmup' : 'meet',
    speed,
    warmup,
    hunt,
    meaning: meaning.step,
    check,
    log: [],
    startedAt: input.now,
    ...(input.short ? { short: true } : {}),
  };
}

/** Starts the check again from the first question with `check` (fresh rounds); only this run is scored. */
export function restartCheck(state: LessonState, check: readonly PickRound[]): LessonState {
  return { ...state, step: 'check', check, checkFrom: state.log.length, checkRun: (state.checkRun ?? 0) + 1 };
}

/** A new set of check rounds for the unit (meaning units include their held-back meaning item). */
export const freshCheck = (input: ItemInput): PickRound[] => buildCheck(input, buildMeaning(input).check);

/** A lesson that is only the check, to do the check of a finished unit again. */
export function createCheckRedo(input: ItemInput & { readonly now: number }): LessonState {
  if (input.unit.listen) {
    return { unitId: input.unit.id, step: 'check', warmup: [], meaning: [], check: [], log: [], startedAt: input.now, checkOnly: true, listen: { checkSize: CHECK_SIZE } };
  }
  return {
    unitId: input.unit.id, step: 'check', warmup: [], meaning: [], check: freshCheck(input),
    log: [], startedAt: input.now, checkOnly: true,
  };
}

export function nextStep(state: LessonState): LessonState {
  let index = Math.min(ORDER.indexOf(state.step) + 1, ORDER.length - 1);
  if (ORDER[index] === 'warmup' && state.warmup.length === 0) index += 1;
  if (ORDER[index] === 'hunt' && (state.hunt?.length ?? 0) === 0) index += 1;
  if (ORDER[index] === 'game2' && (state.short === true || state.listen !== undefined)) index += 1;
  if (ORDER[index] === 'meaning' && state.meaning.length === 0) index += 1;
  return { ...state, step: ORDER[index] as LessonStep };
}

export function logAnswer(state: LessonState, itemId: string, correct: boolean): LessonState {
  return { ...state, log: [...state.log, { step: state.step, itemId, correct }] };
}

export function checkScore(state: LessonState): { correct: number; total: number; mastered: boolean } {
  const firsts = new Map<string, boolean>();
  for (const entry of state.log.slice(state.checkFrom ?? 0)) {
    if (entry.step === 'check' && !firsts.has(entry.itemId)) firsts.set(entry.itemId, entry.correct);
  }
  const correct = [...firsts.values()].filter(Boolean).length;
  const total = state.listen?.checkSize ?? state.check.length;
  return { correct, total, mastered: total > 0 && correct / total >= 0.8 };
}

const StepSchema = z.enum(['speed', 'warmup', 'meet', 'hunt', 'game1', 'game2', 'meaning', 'check', 'reward']);
const PickRoundSchema = z.object({
  itemId: z.string(), prompt: z.string(), options: z.array(z.string()), answer: z.string(),
  display: z.enum(['grapheme', 'word', 'picture', 'spoken', 'meaning']),
  pictures: z.record(z.string(), z.string()).optional(),
  sounds: z.array(z.string()).optional(),
  word: z.string().optional(),
  phrases: z.record(z.string(), z.object({ text: z.string(), keys: z.array(z.string()) })).optional(),
});
const HuntRoundSchema = z.object({
  itemId: z.string(), word: z.string(), picture: z.string(), sound: z.string(), first: z.string(), yes: z.boolean(),
});
/** Validates a lesson loaded from storage before it is resumed. */
export const LessonStateSchema = z.object({
  unitId: z.string(),
  step: StepSchema,
  /** Lessons saved before the speed-sounds step existed have none. */
  speed: z.array(z.string()).optional(),
  warmup: z.array(PickRoundSchema),
  /** Lessons saved before the sound-hunt step existed have none. */
  hunt: z.array(HuntRoundSchema).optional(),
  /** Lessons saved before the meaning step existed have none. */
  meaning: z.array(PickRoundSchema).default([]),
  check: z.array(PickRoundSchema),
  log: z.array(z.object({ step: StepSchema, itemId: z.string(), correct: z.boolean() })),
  startedAt: z.number(),
  checkFrom: z.number().int().min(0).optional(),
  checkRun: z.number().int().min(0).optional(),
  checkOnly: z.boolean().optional(),
  /** Lessons saved before short lessons existed are full lessons. */
  short: z.boolean().optional(),
  /** Lessons saved before Listening Land existed have none. */
  listen: z.object({ checkSize: z.number().int().min(1).max(10) }).optional(),
});

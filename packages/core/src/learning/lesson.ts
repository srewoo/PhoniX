import { z } from 'zod';
import type { PickRound } from './rounds';
import { buildCheck, buildMeaning, buildWarmup, CHECK_SIZE, type ItemInput } from './lessonItems';

export { CHECK_SIZE, type ItemInput };

/** meaning: the morphology meaning round, only in prefix/suffix units (skipped when the lesson has none). */
export type LessonStep = 'warmup' | 'meet' | 'game1' | 'game2' | 'meaning' | 'check' | 'reward';
const ORDER: readonly LessonStep[] = ['warmup', 'meet', 'game1', 'game2', 'meaning', 'check', 'reward'];

export interface AnswerEntry {
  readonly step: LessonStep;
  readonly itemId: string;
  readonly correct: boolean;
}

export interface LessonState {
  readonly unitId: string;
  readonly step: LessonStep;
  readonly warmup: readonly PickRound[];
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
}

export interface CreateLessonInput extends ItemInput {
  readonly dueItemIds: readonly string[];
  readonly now: number;
}

export function createLesson(input: CreateLessonInput): LessonState {
  const warmup = buildWarmup(input.dueItemIds, input);
  const meaning = buildMeaning(input);
  return {
    unitId: input.unit.id,
    step: warmup.length > 0 ? 'warmup' : 'meet',
    warmup,
    meaning: meaning.step,
    check: buildCheck(input, meaning.check),
    log: [],
    startedAt: input.now,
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
  return {
    unitId: input.unit.id, step: 'check', warmup: [], meaning: [], check: freshCheck(input),
    log: [], startedAt: input.now, checkOnly: true,
  };
}

export function nextStep(state: LessonState): LessonState {
  let index = Math.min(ORDER.indexOf(state.step) + 1, ORDER.length - 1);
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
  const total = state.check.length;
  return { correct, total, mastered: total > 0 && correct / total >= 0.8 };
}

const StepSchema = z.enum(['warmup', 'meet', 'game1', 'game2', 'meaning', 'check', 'reward']);
const PickRoundSchema = z.object({
  itemId: z.string(), prompt: z.string(), options: z.array(z.string()), answer: z.string(),
  display: z.enum(['grapheme', 'word', 'picture', 'spoken', 'meaning']),
  pictures: z.record(z.string(), z.string()).optional(),
  sounds: z.array(z.string()).optional(),
  word: z.string().optional(),
  phrases: z.record(z.string(), z.object({ text: z.string(), keys: z.array(z.string()) })).optional(),
});
/** Validates a lesson loaded from storage before it is resumed. */
export const LessonStateSchema = z.object({
  unitId: z.string(),
  step: StepSchema,
  warmup: z.array(PickRoundSchema),
  /** Lessons saved before the meaning step existed have none. */
  meaning: z.array(PickRoundSchema).default([]),
  check: z.array(PickRoundSchema),
  log: z.array(z.object({ step: StepSchema, itemId: z.string(), correct: z.boolean() })),
  startedAt: z.number(),
  checkFrom: z.number().int().min(0).optional(),
  checkRun: z.number().int().min(0).optional(),
  checkOnly: z.boolean().optional(),
});

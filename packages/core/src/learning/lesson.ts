import { z } from 'zod';
import type { Unit } from '../model/schema';
import type { GraphemeCatalog } from '../model/types';
import type { Rng } from '../util/rng';
import { graphemePick, wordPick, type PickRound } from './rounds';

export type LessonStep = 'warmup' | 'meet' | 'game1' | 'game2' | 'check' | 'reward';
const ORDER: readonly LessonStep[] = ['warmup', 'meet', 'game1', 'game2', 'check', 'reward'];
export const CHECK_SIZE = 5;
const WARMUP_SIZE = 3;

export interface AnswerEntry {
  readonly step: LessonStep;
  readonly itemId: string;
  readonly correct: boolean;
}

export interface LessonState {
  readonly unitId: string;
  readonly step: LessonStep;
  readonly warmup: readonly PickRound[];
  readonly check: readonly PickRound[];
  readonly log: readonly AnswerEntry[];
  readonly startedAt: number;
}

export interface CreateLessonInput {
  readonly unit: Unit;
  readonly catalog: GraphemeCatalog;
  readonly dueItemIds: readonly string[];
  readonly taughtGraphemes: readonly string[];
  readonly knownWords: readonly string[];
  readonly rng: Rng;
  readonly now: number;
}

function buildCheck(input: CreateLessonInput): PickRound[] {
  const { unit, catalog, taughtGraphemes, knownWords, rng } = input;
  const graphemeItems = rng.shuffle(unit.focus).slice(0, 2)
    .map((id) => graphemePick(id, catalog, taughtGraphemes, rng));
  const candidates = [...unit.words.map((w) => w.text), ...knownWords];
  const wordItems = rng.shuffle(unit.words).slice(0, CHECK_SIZE - graphemeItems.length)
    .map((w) => wordPick(w, candidates, rng));
  return rng.shuffle([...graphemeItems, ...wordItems]);
}

export function createLesson(input: CreateLessonInput): LessonState {
  const warmup = input.dueItemIds
    .filter((id) => id.startsWith('g:'))
    .slice(0, WARMUP_SIZE)
    .map((id) => graphemePick(id.slice(2), input.catalog, input.taughtGraphemes, input.rng));
  return {
    unitId: input.unit.id,
    step: warmup.length > 0 ? 'warmup' : 'meet',
    warmup,
    check: buildCheck(input),
    log: [],
    startedAt: input.now,
  };
}

export function nextStep(state: LessonState): LessonState {
  const index = ORDER.indexOf(state.step);
  return { ...state, step: ORDER[Math.min(index + 1, ORDER.length - 1)] as LessonStep };
}

export function logAnswer(state: LessonState, itemId: string, correct: boolean): LessonState {
  return { ...state, log: [...state.log, { step: state.step, itemId, correct }] };
}

export function checkScore(state: LessonState): { correct: number; total: number; mastered: boolean } {
  const firsts = new Map<string, boolean>();
  for (const entry of state.log) {
    if (entry.step === 'check' && !firsts.has(entry.itemId)) firsts.set(entry.itemId, entry.correct);
  }
  const correct = [...firsts.values()].filter(Boolean).length;
  const total = state.check.length;
  return { correct, total, mastered: total > 0 && correct / total >= 0.8 };
}

const StepSchema = z.enum(['warmup', 'meet', 'game1', 'game2', 'check', 'reward']);
const PickRoundSchema = z.object({
  itemId: z.string(), prompt: z.string(), options: z.array(z.string()), answer: z.string(), display: z.enum(['grapheme', 'word']),
});
/** Validates a lesson loaded from storage before it is resumed. */
export const LessonStateSchema = z.object({
  unitId: z.string(),
  step: StepSchema,
  warmup: z.array(PickRoundSchema),
  check: z.array(PickRoundSchema),
  log: z.array(z.object({ step: StepSchema, itemId: z.string(), correct: z.boolean() })),
  startedAt: z.number(),
});

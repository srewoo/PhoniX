import type { StoreApi } from 'zustand/vanilla';
import {
  applyLessonResult, checkScore, type ApplyResult, type ProfileProgress, createLesson, createRng, dueItems, LessonStateSchema, logAnswer, nextStep,
  resolveUnit, type LessonState,
} from '@phonix/core';
import { findUnit, GRAPHEMES, knownWordsBefore, taughtGraphemesThrough, WORLD_UNIT_COUNT_BY_ID } from '@phonix/content';
import type { AppState } from './appStore';
import type { AppDeps } from './deps';
import { lessonAudioKeys } from './lessonAudio';

const RESUME_WINDOW_MS = 12 * 60 * 60 * 1000;
const WARMUP_DUE_LIMIT = 3;
/** A resumed lesson keeps its original start, so cap what one lesson can add to the parent's minutes. */
export const MAX_LESSON_MINUTES = 30;

export interface LessonActions {
  startLesson(unitId: string): Promise<void>;
  answer(itemId: string, correct: boolean): void;
  advance(): Promise<void>;
  leaveLesson(): void;
}

type Set = StoreApi<AppState>['setState'];
type Get = StoreApi<AppState>['getState'];

export function lessonSlice(deps: AppDeps, set: Set, get: Get): LessonActions {
  const { repo, audio, clock, diagnostics } = deps;

  const report = (kind: string, e: unknown) =>
    diagnostics.record(kind, e instanceof Error ? e.message : String(e)).catch(() => undefined);

  const persist = (lesson: LessonState) => {
    const id = get().profile?.id;
    if (id) repo.saveInflight(id, lesson).catch((e: unknown) => report('save-inflight-failed', e));
  };

  async function resumable(profileId: string, unitId: string): Promise<LessonState | null> {
    const parsed = LessonStateSchema.safeParse(await repo.inflight(profileId));
    if (!parsed.success || parsed.data.unitId !== unitId) return null;
    return clock.now() - parsed.data.startedAt < RESUME_WINDOW_MS ? parsed.data : null;
  }

  let busy = false;

  function resultOf(lesson: LessonState, from: ProfileProgress): ApplyResult | null {
    const ref = findUnit(lesson.unitId);
    if (!ref) return null;
    const score = checkScore(lesson);
    const minutes = Math.min(MAX_LESSON_MINUTES, Math.max(1, Math.round((clock.now() - lesson.startedAt) / 60_000)));
    return applyLessonResult(from, {
      unitId: lesson.unitId, worldId: ref.world.id, correct: score.correct, total: score.total,
      answers: lesson.log, games: ref.unit.games, minutes,
    }, clock.today(), WORLD_UNIT_COUNT_BY_ID);
  }

  /** Applies the result to the freshest stored progress; if saving fails the child still sees the reward. */
  async function saveResult(profileId: string, lesson: LessonState, fallback: ProfileProgress): Promise<ApplyResult | null> {
    let result: ApplyResult | null = null;
    try {
      await repo.updateProgress(profileId, (fresh) => {
        result = resultOf(lesson, fresh);
        return result ? result.progress : fresh;
      });
      await repo.clearInflight(profileId);
      return result;
    } catch (e) {
      await report('save-progress-failed', e);
      return resultOf(lesson, fallback);
    }
  }

  async function finish(lesson: LessonState): Promise<void> {
    const { profile, progress } = get();
    if (!profile || !progress || !findUnit(lesson.unitId)) return;
    // Clear the lesson synchronously so a second advance() finds nothing to finish.
    set({ lesson: null });
    const result = await saveResult(profile.id, lesson, progress);
    if (!result) return;
    audio.stopMusic();
    audio.sfx('done');
    set({ progress: result.progress, lesson: null, lastResult: { ...result, unitId: lesson.unitId }, screen: { name: 'reward' } });
  }

  async function begin(unitId: string): Promise<void> {
    const { profile, progress, household } = get();
    const ref = findUnit(unitId);
    if (!profile || !progress || !ref) return;
    set({ screen: { name: 'lesson-loading' } });
    const unit = resolveUnit(ref.unit, household.accent);
    const lesson = (await resumable(profile.id, unitId)) ?? createLesson({
      unit, catalog: GRAPHEMES, taughtGraphemes: taughtGraphemesThrough(unitId), knownWords: knownWordsBefore(unitId),
      dueItemIds: dueItems(progress.srs, clock.today(), WARMUP_DUE_LIMIT).map((i) => i.itemId),
      rng: createRng(clock.now()), now: clock.now(),
    });
    await audio.preload(lessonAudioKeys(unit, lesson));
    // The child may have pressed back while the sounds were loading.
    if (get().screen.name !== 'lesson-loading') return;
    audio.startMusic(ref.world.id);
    persist(lesson);
    set({ lesson, screen: { name: 'lesson' } });
  }

  return {
    async startLesson(unitId) {
      if (busy) return;
      busy = true;
      try {
        await begin(unitId);
      } catch (e) {
        await report('start-lesson-failed', e);
        set({ lesson: null, screen: { name: 'map' } });
      } finally {
        busy = false;
      }
    },
    answer(itemId, correct) {
      const lesson = get().lesson;
      if (!lesson) return;
      const next = logAnswer(lesson, itemId, correct);
      persist(next);
      set({ lesson: next });
    },
    async advance() {
      const lesson = get().lesson;
      if (busy || !lesson) return;
      busy = true;
      try {
        const next = nextStep(lesson);
        if (next.step === 'reward') {
          await finish(next);
          return;
        }
        persist(next);
        set({ lesson: next });
        // Hold the guard for one microtask so synchronous repeat calls are ignored.
        await Promise.resolve();
      } catch (e) {
        await report('advance-failed', e);
        set({ lesson: null, screen: { name: 'map' } });
      } finally {
        busy = false;
      }
    },
    leaveLesson() {
      audio.stopVoice();
      audio.stopMusic();
      set({ lesson: null, screen: { name: 'map' } });
    },
  };
}

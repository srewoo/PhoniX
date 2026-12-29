import type { StoreApi } from 'zustand/vanilla';
import {
  applyLessonResult, checkScore, type ApplyResult, type ProfileProgress, createCheckRedo, createLesson, createRng, dueItems, freshCheck, type ItemInput,
  LessonStateSchema, logAnswer, nextStep, resolveUnit, restartCheck, shortLessonsOn, type LessonState,
} from '@phonix/core';
import {
  AFFIX_MEANINGS, findUnit, GRAPHEMES, heartWordsThrough, knownWordsBefore, pictureAlternatives, pictureBank, picturesThrough, taughtGraphemesThrough, wordBankThrough, WORLD_UNIT_COUNT_BY_ID,
} from '@phonix/content';
import type { AppState } from './appStore';
import type { AppDeps } from './deps';
import { challengeFor } from './challengeWord';
import { completedFocus } from './completedFocus';
import { lessonAudioKeys } from './lessonAudio';
import { lessonPictureEmoji, preloadPictures } from './lessonPictures';

const RESUME_WINDOW_MS = 12 * 60 * 60 * 1000;
/**
 * Every due item is passed in: the lesson picks three it can show at this level, so items it cannot show (or many
 * due words) never crowd out sounds and heart words.
 */
const WARMUP_DUE_LIMIT = Number.MAX_SAFE_INTEGER;
/** A resumed lesson keeps its original start, so cap what one lesson can add to the parent's minutes. */
export const MAX_LESSON_MINUTES = 30;

export interface LessonActions {
  startLesson(unitId: string): Promise<void>;
  answer(itemId: string, correct: boolean): void;
  advance(): Promise<void>;
  leaveLesson(): void;
  /** On the check: start it again from the first question, with fresh rounds. */
  restartCheck(): Promise<void>;
  /** After a lesson: do just the check of that unit again. Saved stars never go down. */
  redoCheck(unitId: string): Promise<void>;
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
    // A check-only redo is never resumed as the whole lesson.
    if (!parsed.success || parsed.data.unitId !== unitId || parsed.data.checkOnly) return null;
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
      answers: lesson.log, games: lesson.short ? ref.unit.games.slice(0, 1) : ref.unit.games, minutes,
      seedItemIds: [...ref.unit.focus.map((id) => `g:${id}`), ...ref.unit.heartWords.map((h) => `h:${h}`)],
      checkOnly: lesson.checkOnly === true,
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
    // The lesson a grown-up picked has been played. Failing to clear it only means it is offered once more.
    if (profile.assignedUnit === lesson.unitId) {
      await get().updateProfile(profile.id, { assignedUnit: undefined }).catch((e: unknown) => report('clear-assigned-failed', e));
    }
    set({ progress: result.progress, lesson: null, lastResult: { ...result, unitId: lesson.unitId, challenge: challengeFor(lesson, get().household.accent) }, screen: { name: 'reward' } });
  }

  /** What the round builders need for this unit, at the child's level, with a fresh random seed. */
  function itemInput(unitId: string): ItemInput | null {
    const { profile, household } = get();
    const ref = findUnit(unitId);
    if (!profile || !ref) return null;
    return {
      unit: resolveUnit(ref.unit, household.accent), catalog: GRAPHEMES, taughtGraphemes: taughtGraphemesThrough(unitId),
      knownWords: knownWordsBefore(unitId), rng: createRng(clock.now()), level: profile.level,
      pictures: picturesThrough(unitId), wordBank: wordBankThrough(unitId), pictureBank: pictureBank(), pictureAlts: pictureAlternatives(), heartPool: heartWordsThrough(unitId),
      affixMeanings: AFFIX_MEANINGS,
    };
  }

  /** Loads the sounds, then opens `lesson`; `build` makes it once the unit's round input is ready. */
  async function open(unitId: string, build: (input: ItemInput) => Promise<LessonState>): Promise<void> {
    const ref = findUnit(unitId);
    const input = itemInput(unitId);
    if (!get().progress || !ref || !input) return;
    set({ screen: { name: 'lesson-loading' } });
    const lesson = await build(input);
    preloadPictures(lessonPictureEmoji(input.unit, lesson)); // fetched alongside the sounds, not waited for
    await audio.preload(lessonAudioKeys(input.unit, lesson));
    // The child may have pressed back while the sounds were loading.
    if (get().screen.name !== 'lesson-loading') return;
    audio.startMusic(ref.world.id);
    persist(lesson);
    set({ lesson, screen: { name: 'lesson' } });
  }

  const begin = (unitId: string) => open(unitId, async (input) => {
    const { profile, progress } = get();
    return (profile && (await resumable(profile.id, unitId))) ?? createLesson({
      ...input, dueItemIds: progress ? dueItems(progress.srs, clock.today(), WARMUP_DUE_LIMIT).map((i) => i.itemId) : [], now: clock.now(),
      completedFocus: progress ? completedFocus(progress, unitId) : [], short: profile ? shortLessonsOn(profile) : false,
    });
  });

  /** Runs `job` unless another start or step is in flight; a failure goes back to the map. */
  async function guarded(kind: string, job: () => Promise<void>): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      await job();
    } catch (e) {
      await report(kind, e);
      set({ lesson: null, screen: { name: 'map' } });
    } finally {
      busy = false;
    }
  }

  return {
    startLesson: (unitId) => guarded('start-lesson-failed', () => begin(unitId)),
    redoCheck: (unitId) => guarded('redo-check-failed', () => open(unitId, async (input) => createCheckRedo({ ...input, now: clock.now() }))),
    restartCheck: () => guarded('restart-check-failed', async () => {
      const lesson = get().lesson;
      const input = lesson?.step === 'check' ? itemInput(lesson.unitId) : null;
      if (!lesson || !input) return;
      const rounds = freshCheck(input);
      preloadPictures(lessonPictureEmoji(input.unit, { ...lesson, check: rounds }));
      await audio.preload(lessonAudioKeys(input.unit, { ...lesson, check: rounds }));
      const current = get().lesson; // the child may have left while the sounds loaded
      if (current?.step !== 'check' || current.unitId !== lesson.unitId) return;
      const next = restartCheck(current, rounds);
      persist(next);
      set({ lesson: next });
    }),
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

import { lessonWords, pickChallengeWord, resolveUnit, type Accent, type LessonState } from '@phonix/core';
import { findUnit, taughtGraphemesThrough } from '@phonix/content';

/**
 * The end-of-lesson challenge word for a finished full lesson (none for a check-only redo, or when nothing qualifies).
 * Every curriculum word has a clip (the audio coverage test), so a word from the curriculum always has audio.
 */
export function challengeFor(lesson: LessonState, accent: Accent): string | undefined {
  const ref = findUnit(lesson.unitId);
  // Listening Land teaches no letters, so there is nothing to stretch to.
  if (!ref || lesson.checkOnly || ref.unit.listen) return undefined;
  return pickChallengeWord({
    unit: resolveUnit(ref.unit, accent),
    worldUnits: ref.world.units.map((u) => resolveUnit(u, accent)),
    taught: taughtGraphemesThrough(lesson.unitId),
    used: lessonWords(lesson),
    hasAudio: () => true,
  })?.text;
}

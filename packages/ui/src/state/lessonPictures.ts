import { pictureSrc } from '@phonix/content';
import type { LessonState, Unit } from '@phonix/core';

/** Every picture emoji a lesson can show: the unit's pictured words plus the pictures its rounds and hunt carry. */
export function lessonPictureEmoji(unit: Unit, lesson: LessonState): string[] {
  const rounds = [...lesson.warmup, ...lesson.meaning, ...lesson.check];
  const fromRounds = rounds.flatMap((r) => Object.values(r.pictures ?? {}));
  const fromHunt = (lesson.hunt ?? []).map((h) => h.picture);
  const fromWords = unit.words.flatMap((w) => (w.picture ? [w.picture] : []));
  return [...new Set([...fromWords, ...fromRounds, ...fromHunt])];
}

const warmed = new Map<string, HTMLImageElement>();

/** Starts fetching and decoding the pictures so a round's pictures are ready when it opens. No-op where there is no `Image`. */
export function preloadPictures(emoji: readonly string[]): void {
  if (typeof Image === 'undefined') return;
  for (const e of emoji) {
    const src = pictureSrc(e);
    if (warmed.has(src)) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    warmed.set(src, img); // kept so the decoded bitmap is not dropped before it is used
  }
}

import { graphemeAudioKey, sentenceAudioKey, wordAudioKey, type LessonState, type Unit } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';

/** Every clip a lesson can need, decoded up front so no first sound is clipped. */
export function lessonAudioKeys(unit: Unit, lesson: LessonState): string[] {
  const graphemeKeys = [...new Set([...unit.focus, ...unit.words.flatMap((w) => w.graphemes)])]
    .map((id) => GRAPHEMES.get(id)).filter((g) => g !== undefined).map(graphemeAudioKey);
  return [
    ...graphemeKeys,
    ...unit.words.flatMap((w) => [wordAudioKey(w.text), ...(w.from ? [wordAudioKey(w.from)] : [])]),
    ...unit.heartWords.map(wordAudioKey),
    ...unit.sentences.map((_, i) => sentenceAudioKey(unit.id, i)),
    ...[...lesson.warmup, ...lesson.check].map((r) => r.prompt),
    ...unit.games.map((g) => `instruction.${g}`),
    'instruction.warmup', 'instruction.meet', 'instruction.check',
  ];
}

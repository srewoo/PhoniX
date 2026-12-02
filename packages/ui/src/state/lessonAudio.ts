import { graphemeAudioKey, sentenceAudioKey, wordAudioKey, type LessonState, type Unit } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import { CHECK_INSTRUCTION_KEYS } from './checkInstruction';

/** Feedback, teaching and spoken-label clips any lesson can play. */
const LESSON_EXTRAS = [
  'instruction.reveal', 'instruction.letters-make-sounds', 'instruction.heart-word', 'instruction.label-hop',
  'instruction.label-start-again', 'instruction.label-all-sounds', 'instruction.label-undo', 'instruction.label-keep',
  'instruction.label-swim', 'instruction.label-sounds-again', 'instruction.label-ready', 'instruction.label-check',
  'instruction.label-check-again', 'instruction.label-redo-check', 'instruction.restart-ask', 'instruction.label-restart-yes',
  'instruction.label-restart-no',
];

/** Every clip a lesson can need, decoded up front so no first sound is clipped. */
export function lessonAudioKeys(unit: Unit, lesson: LessonState): string[] {
  const rounds = [...lesson.warmup, ...lesson.meaning, ...lesson.check];
  const graphemeKeys = [...new Set([...unit.focus, ...unit.words.flatMap((w) => w.graphemes), ...rounds.flatMap((r) => r.sounds ?? [])])]
    .map((id) => GRAPHEMES.get(id)).filter((g) => g !== undefined).map(graphemeAudioKey);
  return [
    ...graphemeKeys,
    ...unit.words.flatMap((w) => [wordAudioKey(w.text), ...(w.from ? [wordAudioKey(w.from)] : [])]),
    ...unit.heartWords.map(wordAudioKey),
    ...unit.sentences.map((_, i) => sentenceAudioKey(unit.id, i)),
    ...rounds.map((r) => r.prompt),
    // Spoken (audio-first) items say every option when its ear is tapped.
    ...rounds.filter((r) => r.display === 'spoken').flatMap((r) => r.options.map(wordAudioKey)),
    // Meaning rounds say each choice as clips around the base word ("not" + "fair").
    ...rounds.flatMap((r) => Object.values(r.phrases ?? {}).flatMap((p) => p.keys)),
    ...(lesson.meaning.length > 0 ? ['instruction.meaning'] : []),
    ...unit.games.map((g) => `instruction.${g}`),
    'instruction.warmup', 'instruction.meet', 'instruction.check', ...CHECK_INSTRUCTION_KEYS, ...LESSON_EXTRAS,
  ];
}

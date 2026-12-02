import { graphemeAudioKey, sentenceAudioKey, wordAudioKey, type LessonState, type Unit } from '@phonix/core';
import { GRAPHEMES, storyForUnit, storyKey, tipKey, tipsForFocus } from '@phonix/content';
import { FINALE_MIN } from '../screens/finaleRounds';
import { CHECK_INSTRUCTION_KEYS } from './checkInstruction';
import { listeningAudioKeys } from './listeningAudio';
import { TRACE_AUDIO_KEYS, traceLetter } from '../tracing/traceLogic';

/** Feedback, teaching and spoken-label clips any lesson can play. */
const LESSON_EXTRAS = [
  'instruction.reveal', 'instruction.letters-make-sounds', 'instruction.heart-word', 'instruction.label-hop',
  'instruction.label-start-again', 'instruction.label-all-sounds', 'instruction.label-undo', 'instruction.label-keep',
  'instruction.label-swim', 'instruction.label-sounds-again', 'instruction.label-ready', 'instruction.label-check',
  'instruction.label-check-again', 'instruction.label-redo-check', 'instruction.restart-ask', 'instruction.label-restart-yes',
  'instruction.label-restart-no',
];

/** What the speed-sounds step plays: its instructions and button labels, plus each sound it drills. */
const SPEED_EXTRAS = ['instruction.speed', 'instruction.speed-faster', 'instruction.say-it', 'instruction.label-skip', 'instruction.label-hear-it'];

/** What the sound-hunt step says besides the words and sounds of its rounds. */
const HUNT_EXTRAS = [
  'instruction.hunt', 'instruction.hunt-listen', 'instruction.hunt-does', 'instruction.hunt-starts', 'instruction.label-yes', 'instruction.label-no',
];
/** What the speed-sounds finale says ("Which sound is missing?"). */
const FINALE_EXTRAS = ['instruction.finale-look', 'instruction.finale-missing'];

/** The unit's rule story (if any), its example words and the replay control. */
function storyKeys(unit: Unit): string[] {
  const story = storyForUnit(unit.id);
  return story ? [storyKey(story), 'instruction.label-hear-story', ...story.demo.flatMap((d) => [...(d.from ? [wordAudioKey(d.from)] : []), wordAudioKey(d.to)])] : [];
}

/** Every clip a lesson can need, decoded up front so no first sound is clipped. */
export function lessonAudioKeys(unit: Unit, lesson: LessonState): string[] {
  if (unit.listen) return listeningAudioKeys(unit);
  const rounds = [...lesson.warmup, ...lesson.meaning, ...lesson.check];
  const speed = lesson.speed ?? [];
  const hunt = lesson.hunt ?? [];
  const graphemeKeys = [...new Set([...unit.focus, ...speed, ...hunt.flatMap((h) => [h.sound, h.first]), ...unit.words.flatMap((w) => w.graphemes), ...rounds.flatMap((r) => r.sounds ?? [])])]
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
    ...(speed.length > 0 ? SPEED_EXTRAS : []),
    ...(speed.length >= FINALE_MIN && lesson.short !== true ? FINALE_EXTRAS : []),
    ...hunt.map((h) => wordAudioKey(h.word)),
    ...(hunt.length > 0 ? HUNT_EXTRAS : []),
    'instruction.label-next-sound', 'instruction.label-previous-sound', 'instruction.say-it',
    // The end-of-lesson challenge card's spoken lines and labels.
    'instruction.challenge-intro', 'instruction.label-challenge', 'instruction.label-hear-word', 'instruction.label-close',
    // "How to say it" tips on the meet card, and the control that says one again.
    ...tipsForFocus(unit.focus.map((id) => GRAPHEMES.get(id))).flatMap((t) => (t ? [tipKey(t.phoneme)] : [])),
    'instruction.label-hear-tip', 'instruction.label-read-chunks',
    ...storyKeys(unit),
    ...(lesson.short ? unit.games.slice(0, 1) : unit.games).map((g) => `instruction.${g}`),
    // Letter tracing on the meet card (single letters only).
    ...(unit.focus.some((id) => { const g = GRAPHEMES.get(id); return g !== undefined && traceLetter(g) !== undefined; }) ? TRACE_AUDIO_KEYS : []),
    'instruction.warmup', 'instruction.meet', 'instruction.check', ...CHECK_INSTRUCTION_KEYS, ...LESSON_EXTRAS,
  ];
}

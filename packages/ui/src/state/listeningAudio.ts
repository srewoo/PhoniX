import { graphemeAudioKey, wordAudioKey, type Unit } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';

const COMMON = ['instruction.check', 'instruction.reveal', 'instruction.label-ready', 'instruction.label-hear-it'];

/** What each Listening Land game says besides its words. */
const BY_KIND = {
  rhyme: ['instruction.rhyme-time', 'instruction.rhyme-time-pick', 'instruction.rhyme-do-these', 'instruction.rhyme-which', 'instruction.rhyme-yes-line',
    'instruction.rhyme-no-line', 'instruction.label-yes', 'instruction.label-no', 'instruction.say-it'],
  beats: ['instruction.clap-beats', 'instruction.label-drum', 'instruction.label-check', 'instruction.label-start-again'],
  blend: ['instruction.sound-talk', 'instruction.say-it'],
  spy: ['instruction.i-spy', 'instruction.hunt-listen', 'instruction.hunt-does', 'instruction.hunt-starts', 'instruction.label-yes', 'instruction.label-no'],
} as const;

/**
 * Every clip a Listening Land lesson can need, decoded up front: the owl's intro, the game's lines and labels, each pictured word
 * and the sounds of the words (Sound talk says them one by one) or the asked-about first sounds (I spy).
 */
export function listeningAudioKeys(unit: Unit): string[] {
  const kind = unit.listen?.kind;
  if (!kind) return [];
  const ids = new Set([...(kind === 'blend' ? unit.words.flatMap((w) => w.graphemes) : []), ...(kind === 'spy' ? unit.listen?.sounds ?? [] : [])]);
  const sounds = [...ids].map((id) => GRAPHEMES.get(id)).filter((g) => g !== undefined).map(graphemeAudioKey);
  // Spy also says "<word> starts with <first sound>" after a miss: the first sound of every word.
  const firsts = kind === 'spy' ? [...new Set(unit.words.map((w) => GRAPHEMES.get(w.graphemes[0] as string)).filter((g) => g !== undefined).map(graphemeAudioKey))] : [];
  return [...new Set([`instruction.listen-intro-${kind}`, ...COMMON, ...BY_KIND[kind], ...unit.words.map((w) => wordAudioKey(w.text)), ...sounds, ...firsts])];
}

import type { Level } from './types';

export const GAME_IDS = [
  'sound-pop', 'sound-slide', 'stepping-stones', 'build-a-word', 'magic-wand',
  'word-fishing', 'rhyme-pond', 'sorting-baskets', 'syllable-chop', 'sentence-train',
  // Listening Land (world 0): by ear and pictures only, Basic.
  'rhyme-time', 'clap-beats', 'sound-talk', 'i-spy',
] as const;
export type GameId = (typeof GAME_IDS)[number];

/** The four listening games of world 0. */
export const LISTENING_GAME_IDS: readonly GameId[] = ['rhyme-time', 'clap-beats', 'sound-talk', 'i-spy'];
/** The games of worlds 1 to 8: "tried every game" counts only these, so a child who skips Listening Land can still earn it. */
export const CORE_GAME_IDS: readonly GameId[] = GAME_IDS.filter((g) => !LISTENING_GAME_IDS.includes(g));

const ALL: readonly Level[] = ['basic', 'intermediate', 'advanced'];

export const GAME_LEVELS: Readonly<Record<GameId, readonly Level[]>> = {
  'sound-pop': ['basic', 'intermediate'],
  'sound-slide': ['basic', 'intermediate'],
  'stepping-stones': ['basic', 'intermediate'],
  'build-a-word': ALL,
  'magic-wand': ['intermediate', 'advanced'],
  'word-fishing': ALL,
  'rhyme-pond': ['basic'],
  'sorting-baskets': ['intermediate', 'advanced'],
  'syllable-chop': ['advanced'],
  'sentence-train': ['intermediate', 'advanced'],
  'rhyme-time': ['basic'],
  'clap-beats': ['basic'],
  'sound-talk': ['basic'],
  'i-spy': ['basic'],
};

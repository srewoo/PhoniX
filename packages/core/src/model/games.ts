import type { Level } from './types';

export const GAME_IDS = [
  'sound-pop', 'sound-slide', 'stepping-stones', 'build-a-word', 'magic-wand',
  'word-fishing', 'rhyme-pond', 'sorting-baskets', 'syllable-chop', 'sentence-train',
] as const;
export type GameId = (typeof GAME_IDS)[number];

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
};

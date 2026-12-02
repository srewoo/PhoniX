import type { GameId } from '@phonix/core';
import type { GameModule } from './types';
import { soundPop } from './sound-pop';
import { soundSlide } from './sound-slide';
import { steppingStones } from './stepping-stones';
import { buildAWord } from './build-a-word';
import { magicWand } from './magic-wand';
import { wordFishing } from './word-fishing';
import { rhymePond } from './rhyme-pond';
import { sortingBaskets } from './sorting-baskets';
import { syllableChop } from './syllable-chop';
import { sentenceTrain } from './sentence-train';
import { rhymeTime } from './rhyme-time';
import { clapBeats } from './clap-beats';
import { soundTalk } from './sound-talk';
import { iSpy } from './i-spy';

type AnyRound = { readonly itemId: string };

/** Erases a module's round type so all of them fit one registry; the host only passes a module its own rounds. */
const erase = <R extends AnyRound>(m: GameModule<R>): GameModule<AnyRound> => m as unknown as GameModule<AnyRound>;

export const GAMES: Readonly<Record<GameId, GameModule<AnyRound>>> = {
  'sound-pop': erase(soundPop), 'sound-slide': erase(soundSlide), 'stepping-stones': erase(steppingStones),
  'build-a-word': erase(buildAWord), 'magic-wand': erase(magicWand), 'word-fishing': erase(wordFishing),
  'rhyme-pond': erase(rhymePond), 'sorting-baskets': erase(sortingBaskets),
  'syllable-chop': erase(syllableChop), 'sentence-train': erase(sentenceTrain),
  'rhyme-time': erase(rhymeTime), 'clap-beats': erase(clapBeats), 'sound-talk': erase(soundTalk), 'i-spy': erase(iSpy),
};

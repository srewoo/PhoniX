import { themeOf } from '@phonix/core';
import { useApp } from '../state/AppProvider';

export type Theme = 'playful' | 'calm';

/**
 * Child-facing wording per theme. Older children (the calm theme) get plainer, less babyish lines; the features behind them
 * (owl, stickers, garden) are the same. Spoken clips are not swapped: Basic is always playful.
 */
const WORDS = {
  mapDone: { playful: "Today's adventure is done. Your owl is proud of you.", calm: 'Done for today. Nice work.' },
  nextLesson: { playful: 'Next adventure', calm: 'Next lesson' },
  stickersNav: { playful: 'Stickers', calm: 'Progress' },
  stickerBookTitle: { playful: 'Sticker book', calm: 'Your progress' },
  owlHappy: { playful: 'Your owl is happy', calm: 'Well done' },
  newSticker: { playful: 'A new sticker is in your sticker book.', calm: 'A new sticker was added to your progress.' },
  restOwl: { playful: 'Your owl is resting', calm: 'Taking a break' },
  restLine: { playful: 'Great work today. Your owl will be here next time.', calm: 'Good work today. Your progress is saved.' },
  playAgainHint: { playful: 'Play once more to open the next one.', calm: 'One more go opens the next one.' },
} as const;

export type ToneKey = keyof typeof WORDS;

export const toneText = (theme: Theme, key: ToneKey): string => WORDS[key][theme];

/** The signed-in profile's theme (playful until a profile is chosen). */
export function useTheme(): Theme {
  return useApp((s) => (s.profile ? themeOf(s.profile) : 'playful'));
}

/** Returns a lookup bound to the current profile's theme. */
export function useTone(): (key: ToneKey) => string {
  const theme = useTheme();
  return (key) => toneText(theme, key);
}

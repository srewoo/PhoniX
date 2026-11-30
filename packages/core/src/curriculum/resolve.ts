import type { Unit } from '../model/schema';
import type { Accent, Grapheme } from '../model/types';

export function resolveUnit(unit: Unit, accent: Accent): Unit {
  if (accent === 'uk' && unit.uk) return { ...unit, words: unit.uk.words };
  return unit;
}

export const graphemeAudioKey = (g: Grapheme): string =>
  g.phoneme ? `phoneme.${g.phoneme}` : `morpheme.${g.id}`;
export const wordAudioKey = (text: string): string => `word.${text}`;
export const sentenceAudioKey = (unitId: string, index: number): string => `sentence.${unitId}.${index}`;
export const storyAudioKey = (worldId: number, page: number): string => `story.w${worldId}.p${page}`;

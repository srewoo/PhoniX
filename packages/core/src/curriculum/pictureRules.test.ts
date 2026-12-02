import { describe, expect, it } from 'vitest';
import type { World } from '../model/schema';
import { checkPictures } from './pictureRules';

const world = (words: { text: string; graphemes: string[]; picture?: string }[]): World => ({
  id: 1, slug: 'meadow', title: 'Meadow', level: 'basic',
  units: [{ id: 'w1-u01', title: 'x', focus: [], words, nonsense: [], heartWords: [], sentences: [], games: ['sound-pop', 'sound-slide'] }],
  storybook: { title: 'x', pages: [] },
});
const g = (t: string) => t.split('');

describe('checkPictures', () => {
  it('rejects one emoji for two words in a world (can and tin)', () => {
    expect(checkPictures(world([{ text: 'can', graphemes: g('can'), picture: '🥫' }, { text: 'tin', graphemes: g('tin'), picture: '🥫' }])))
      .toEqual(['meadow: picture 🥫 is used for both "can" and "tin"']);
  });
  it('allows the same word to repeat its picture', () => {
    expect(checkPictures(world([{ text: 'pig', graphemes: g('pig'), picture: '🐷' }, { text: 'pig', graphemes: g('pig'), picture: '🐷' }]))).toEqual([]);
  });
  it('rejects weapon-like pictures', () => {
    expect(checkPictures(world([{ text: 'chop', graphemes: ['ch', 'o', 'p'], picture: '🪓' }])))
      .toEqual(['w1-u01: word "chop" uses a weapon-like picture 🪓']);
  });
});

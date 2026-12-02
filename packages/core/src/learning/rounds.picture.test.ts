import { describe, expect, it } from 'vitest';
import { createRng } from '../util/rng';
import { heartPick, pictureWordPick, wordPick } from './rounds';

const pictures = new Map([['cat', '🐱'], ['hat', '🎩'], ['bat', '🦇'], ['map', '🗺️']]);
const word = (text: string) => ({ text, graphemes: text.split('') });

describe('pictureWordPick', () => {
  it('offers picture options so a pre-reader can answer by listening', () => {
    const round = pictureWordPick(word('cat'), ['hat', 'bat', 'map', 'sat'], pictures, createRng(1));
    expect(round).not.toBeNull();
    expect(round!.display).toBe('picture');
    expect(round!.options).toContain('cat');
    expect(round!.options).toHaveLength(3);
    for (const o of round!.options) expect(round!.pictures?.[o]).toBe(pictures.get(o));
  });
  it('keeps the grapheme breakdown so the answer can be sounded out', () => {
    expect(pictureWordPick(word('cat'), ['hat', 'bat'], pictures, createRng(1))!.sounds).toEqual(['c', 'a', 't']);
  });
  it('returns null when the word or enough distractors have no picture', () => {
    expect(pictureWordPick(word('sat'), ['hat', 'bat'], pictures, createRng(1))).toBeNull();
    expect(pictureWordPick(word('cat'), ['sat', 'hat'], pictures, createRng(1))).toBeNull();
  });
  it('never repeats a picture across options', () => {
    const dup = new Map([...pictures, ['kitten', '🐱']]);
    for (let seed = 0; seed < 10; seed++) {
      const r = pictureWordPick(word('cat'), ['kitten', 'hat', 'bat'], dup, createRng(seed))!;
      expect(new Set(r.options.map((o) => r.pictures?.[o])).size).toBe(3);
    }
  });
});

describe('wordPick sounds', () => {
  it('records the graphemes of the answer', () => {
    expect(wordPick(word('sat'), ['pat', 'sit'], createRng(2)).sounds).toEqual(['s', 'a', 't']);
  });
});

describe('heartPick', () => {
  it('builds an h: item with the word audio and other heart words as options', () => {
    const r = heartPick('the', ['is', 'to', 'the', 'go'], createRng(3));
    expect(r).toMatchObject({ itemId: 'h:the', prompt: 'word.the', answer: 'the', display: 'word' });
    expect(r.options).toHaveLength(3);
    expect(new Set(r.options).size).toBe(3);
    expect(r.options).toContain('the');
  });
});

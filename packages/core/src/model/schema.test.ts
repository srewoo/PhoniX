import { describe, expect, it } from 'vitest';
import { UnitSchema, WorldSchema } from './schema';

const word = (text: string, graphemes: string[]) => ({ text, graphemes });
const unit = {
  id: 'w1-u01',
  title: 's a t p',
  focus: ['s', 'a', 't', 'p'],
  words: [word('at', ['a', 't']), word('sat', ['s', 'a', 't']), word('pat', ['p', 'a', 't']),
    word('tap', ['t', 'a', 'p']), word('sap', ['s', 'a', 'p']), word('spat', ['s', 'p', 'a', 't'])],
  games: ['sound-pop', 'sound-slide'],
};

describe('UnitSchema', () => {
  it('applies defaults', () => {
    const parsed = UnitSchema.parse(unit);
    expect(parsed.nonsense).toEqual([]);
    expect(parsed.heartWords).toEqual([]);
    expect(parsed.sentences).toEqual([]);
  });
  it('rejects unknown fields', () => {
    expect(() => UnitSchema.parse({ ...unit, extra: true })).toThrow();
  });
  it('rejects an unknown game id', () => {
    expect(() => UnitSchema.parse({ ...unit, games: ['sound-pop', 'chess'] })).toThrow();
  });
  it('rejects uppercase word text', () => {
    expect(() => UnitSchema.parse({ ...unit, words: [word('Cat', ['c', 'a', 't'])] })).toThrow();
  });
});

describe('WorldSchema', () => {
  it('requires a storybook with at least 6 pages', () => {
    const world = { id: 1, slug: 'meadow', title: 'Meadow of Sounds', level: 'basic', units: [unit],
      storybook: { title: 'Sat', pages: [{ text: 'at' }] } };
    expect(() => WorldSchema.parse(world)).toThrow();
  });
});

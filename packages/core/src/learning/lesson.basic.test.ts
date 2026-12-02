import { describe, expect, it } from 'vitest';
import { TEST_CATALOG } from '../curriculum/testCatalog';
import { createRng } from '../util/rng';
import { createLesson, LessonStateSchema } from './lesson';

const w = (text: string) => ({ text, graphemes: text.split('') });
const unit = {
  id: 'w1-u05', title: 'cat', focus: ['c', 'k'], nonsense: [], heartWords: [], sentences: [],
  games: ['sound-pop', 'sound-slide'] as ['sound-pop', 'sound-slide'],
  words: ['cat', 'cap', 'kit', 'tap', 'pat', 'sat'].map(w),
};
const pictures = new Map([['cat', '🐱'], ['cap', '🧢'], ['kit', '🧰'], ['tap', '🚰'], ['pit', '🕳️']]);
const base = {
  unit, catalog: TEST_CATALOG, taughtGraphemes: ['s', 'a', 't', 'p', 'i', 'c', 'k'], knownWords: ['pit', 'sit'],
  dueItemIds: [] as string[], rng: createRng(4), now: 0,
};

describe('lesson check on Basic', () => {
  it('uses picture options for every word item so a non-reader can answer', () => {
    const s = createLesson({ ...base, level: 'basic', pictures });
    const words = s.check.filter((r) => r.itemId.startsWith('w:'));
    expect(words.length).toBeGreaterThan(0);
    for (const r of words) expect(r.display).toBe('picture');
    expect(s.check).toHaveLength(5);
  });
  it('fills with sound items when there are not enough pictured words', () => {
    const satp = { ...unit, focus: ['s', 'a', 't', 'p'], words: ['at', 'sat', 'pat', 'tap', 'sap', 'spat'].map(w) };
    const s = createLesson({ ...base, unit: satp, level: 'basic', pictures: new Map() });
    expect(s.check.every((r) => r.display === 'grapheme')).toBe(true);
    expect(s.check.map((r) => r.itemId).sort()).toEqual(['g:a', 'g:p', 'g:s', 'g:t']);
  });
  it('never gives a Basic child written options: spoken word items fill a check with no pictures', () => {
    const th = { ...unit, focus: ['th'], words: ['thin', 'this', 'that', 'than', 'then', 'math'].map(w) };
    const s = createLesson({ ...base, unit: th, level: 'basic', pictures: new Map() });
    expect(s.check).toHaveLength(5);
    expect(s.check.filter((r) => r.display === 'spoken')).toHaveLength(4);
    expect(s.check.some((r) => r.display === 'word')).toBe(false);
    for (const r of s.check.filter((x) => x.display === 'spoken')) expect(r.sounds?.length).toBeGreaterThan(0);
  });
  it('keeps written word options above Basic', () => {
    const s = createLesson({ ...base, level: 'intermediate', pictures });
    expect(s.check.filter((r) => r.itemId.startsWith('w:')).every((r) => r.display === 'word')).toBe(true);
  });
  it('leaves heart words out of the Basic check (they must be read), still teaching them elsewhere', () => {
    const heart = { ...unit, heartWords: ['the', 'is'] };
    const s = createLesson({ ...base, unit: heart, level: 'basic', pictures, heartPool: ['to'] });
    expect(s.check.some((r) => r.itemId.startsWith('h:'))).toBe(false);
  });
  it('includes one heart word item when the unit teaches heart words', () => {
    const heart = { ...unit, heartWords: ['the', 'is'] };
    const s = createLesson({ ...base, unit: heart, level: 'intermediate', pictures, heartPool: ['to'] });
    const items = s.check.filter((r) => r.itemId.startsWith('h:'));
    expect(items).toHaveLength(1);
    expect(items[0]!.options.length).toBeGreaterThanOrEqual(2);
  });
});

describe('warm-up review', () => {
  it('reviews due words and heart words, not only graphemes', () => {
    const wordBank = new Map([['tap', w('tap')], ['pit', w('pit')]]);
    const s = createLesson({
      ...base, level: 'intermediate', pictures, wordBank, heartPool: ['the', 'is', 'to'],
      dueItemIds: ['g:s', 'w:tap', 'h:the'],
    });
    expect(s.warmup.map((r) => r.itemId)).toEqual(['g:s', 'w:tap', 'h:the']);
  });
  it('always brings one word item into the warm-up when one is due', () => {
    const wordBank = new Map([['tap', w('tap')]]);
    const s = createLesson({ ...base, wordBank, dueItemIds: ['g:s', 'g:a', 'g:t', 'g:p', 'w:tap'] });
    expect(s.warmup).toHaveLength(3);
    expect(s.warmup.some((r) => r.itemId === 'w:tap')).toBe(true);
  });
  it('reviews a Basic word with no picture in its spoken form', () => {
    const wordBank = new Map([['sat', w('sat')]]);
    const s = createLesson({ ...base, level: 'basic', pictures, wordBank, dueItemIds: ['w:sat', 'g:s'] });
    expect(s.warmup.map((r) => [r.itemId, r.display])).toEqual([['w:sat', 'spoken'], ['g:s', 'grapheme']]);
  });
  it('does not starve sounds and heart words when many unpictured words are due on Basic', () => {
    const missed = ['sit', 'tin', 'nap', 'sip', 'tip', 'pit', 'spin', 'tan', 'it', 'in', 'pin', 'pan'];
    const wordBank = new Map(missed.map((t) => [t, w(t)]));
    const due = [...missed.map((t) => `w:${t}`), 'g:s', 'h:the', 'g:a'];
    const s = createLesson({ ...base, level: 'basic', pictures: new Map(), wordBank, heartPool: ['the', 'is', 'to'], dueItemIds: due });
    expect(s.warmup).toHaveLength(3);
    expect(s.warmup.map((r) => r.itemId).sort()).toEqual(['g:s', 'h:the', 'w:sit']);
  });
  it('caps word items at one so sounds keep their slots', () => {
    const wordBank = new Map([['tap', w('tap')], ['pit', w('pit')], ['sit', w('sit')]]);
    const s = createLesson({ ...base, wordBank, dueItemIds: ['w:tap', 'w:pit', 'w:sit', 'g:s', 'g:a'] });
    expect(s.warmup.map((r) => r.itemId)).toEqual(['w:tap', 'g:s', 'g:a']);
  });
  it('stores picture rounds in a shape the resume schema accepts', () => {
    const s = createLesson({ ...base, level: 'basic', pictures });
    expect(LessonStateSchema.safeParse(JSON.parse(JSON.stringify(s))).success).toBe(true);
  });
});

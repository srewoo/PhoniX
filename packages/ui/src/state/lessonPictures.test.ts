import { afterEach, describe, expect, it, vi } from 'vitest';
import { pictureSrc, findUnit } from '@phonix/content';
import type { LessonState } from '@phonix/core';
import { lessonPictureEmoji, preloadPictures } from './lessonPictures';

const unit = findUnit('w1-u02')!.unit;
const lesson = {
  warmup: [{ pictures: { a: '🐛' } }], meaning: [], check: [{ pictures: { b: '🐜', c: '🐛' } }],
  hunt: [{ picture: '🐷' }],
} as unknown as LessonState;

afterEach(() => vi.unstubAllGlobals());

describe('lessonPictureEmoji', () => {
  it('collects the unit words, round pictures and hunt pictures once each', () => {
    const all = lessonPictureEmoji(unit, lesson);
    expect(all).toEqual(expect.arrayContaining(['🐛', '🐜', '🐷']));
    expect(new Set(all).size).toBe(all.length);
    for (const w of unit.words) if (w.picture) expect(all).toContain(w.picture);
  });

  it('copes with a saved lesson that has no hunt', () => {
    expect(() => lessonPictureEmoji(unit, { ...lesson, hunt: undefined } as unknown as LessonState)).not.toThrow();
  });
});

describe('preloadPictures', () => {
  it('starts one same-origin image fetch per picture and never repeats one', () => {
    const made: { src: string }[] = [];
    class FakeImage { src = ''; decoding = ''; constructor() { made.push(this); } }
    vi.stubGlobal('Image', FakeImage);
    preloadPictures(['🦊', '🦊', '🐸']);
    preloadPictures(['🐸']);
    expect(made.map((i) => i.src)).toEqual([pictureSrc('🦊'), pictureSrc('🐸')]);
    expect(made.every((i) => !/^(https?:)?\/\//.test(i.src))).toBe(true);
  });

  it('does nothing where there is no Image', () => {
    vi.stubGlobal('Image', undefined);
    expect(() => preloadPictures(['🐱'])).not.toThrow();
  });
});

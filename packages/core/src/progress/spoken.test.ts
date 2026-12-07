import { describe, expect, it } from 'vitest';
import { emptyProgress, ProgressSchema, themeOf } from './schema';
import { noteSpoken, SPOKEN_MAX } from './practise';

describe('noteSpoken', () => {
  it('counts tries and heard separately and stays schema-valid', () => {
    let p = noteSpoken(emptyProgress('a'), 'cat', false, 1);
    p = noteSpoken(p, 'cat', true, 2);
    expect(p.spoken?.cat).toEqual({ tries: 2, heard: 1, lastAt: 2 });
    expect(ProgressSchema.safeParse(p).success).toBe(true);
  });

  it('keeps only the most recent SPOKEN_MAX words', () => {
    let p = emptyProgress('a');
    for (let i = 0; i <= SPOKEN_MAX; i++) p = noteSpoken(p, `w${i}`, true, i);
    expect(Object.keys(p.spoken ?? {})).toHaveLength(SPOKEN_MAX);
    expect(p.spoken?.w0).toBeUndefined();
  });
});

describe('themeOf', () => {
  it('is calm by default only for Advanced, and a grown-up choice wins', () => {
    expect(themeOf({ level: 'basic' })).toBe('playful');
    expect(themeOf({ level: 'advanced' })).toBe('calm');
    expect(themeOf({ level: 'advanced', theme: 'playful' })).toBe('playful');
    expect(themeOf({ level: 'basic', theme: 'calm' })).toBe('calm');
  });
});

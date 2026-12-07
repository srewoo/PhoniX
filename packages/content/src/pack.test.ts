import { describe, expect, it } from 'vitest';
import { contentFor, registerPack, type ContentPack } from './pack';
import { GRAPHEMES, HEART_WORDS, INSTRUCTIONS, PHONEMES, PRAISE, RULE_STORIES, SOUND_TIPS, WORLDS } from './index';

describe('content packs', () => {
  it('contentFor("en") is exactly the current English exports', () => {
    const en = contentFor('en');
    expect(en.language).toBe('en');
    expect(en.worlds).toBe(WORLDS);
    expect(en.graphemes).toBe(GRAPHEMES);
    expect(en.phonemes).toBe(PHONEMES);
    expect(en.instructions).toBe(INSTRUCTIONS);
    expect(en.praise).toBe(PRAISE);
    expect(en.heartWords).toBe(HEART_WORDS);
    expect(en.soundTips).toBe(SOUND_TIPS);
    expect(en.ruleStories).toBe(RULE_STORIES);
  });
  it('defaults to English when no language, or an unknown one, is given', () => {
    expect(contentFor()).toBe(contentFor('en'));
    expect(contentFor('xx' as 'en')).toBe(contentFor('en'));
  });
  it('registerPack makes a pack available by language', () => {
    const fake = { ...contentFor('en'), language: 'zz' as 'en', praise: ['Bien'] } satisfies ContentPack;
    registerPack(fake);
    expect(contentFor('zz' as 'en').praise).toEqual(['Bien']);
  });
});

import { describe, expect, it } from 'vitest';
import type { Unit } from '../model/schema';
import { graphemeAudioKey, resolveUnit, wordAudioKey } from './resolve';

describe('resolve', () => {
  it('uses uk words for the uk accent', () => {
    const unit: Unit = {
      id: 'w1-u01', title: 'the a', focus: [], words: [{ text: 'a', graphemes: ['a'] }],
      nonsense: [], heartWords: [], sentences: [], games: ['sound-pop', 'sound-slide'],
      uk: { words: [{ text: 'b', graphemes: ['b'] }] },
    };
    expect(resolveUnit(unit, 'uk').words[0]?.text).toBe('b');
    expect(resolveUnit(unit, 'us').words[0]?.text).toBe('a');
  });
  it('builds audio keys', () => {
    expect(graphemeAudioKey({ id: 'sh', display: 'sh', kind: 'consonant', phoneme: 'sh' })).toBe('phoneme.sh');
    expect(graphemeAudioKey({ id: 'un', display: 'un', kind: 'morpheme', phoneme: null, say: 'un' })).toBe('morpheme.un');
    expect(wordAudioKey('cat')).toBe('word.cat');
  });
});

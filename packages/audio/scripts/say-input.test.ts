import { describe, expect, it } from 'vitest';
import { sayInput } from './say-input';

describe('sayInput', () => {
  it('refuses phoneme jobs and points at the Kokoro generator', () => {
    const job = { key: 'phoneme.s', kind: 'phoneme', phon: { us: 's', uk: 's' } } as const;
    expect(() => sayInput(job)).toThrow(/generate-phonemes\.py/);
  });
  it('reads words at word rate and sentences at sentence rate', () => {
    expect(sayInput({ key: 'word.cat', kind: 'text', text: 'cat' })).toEqual({ input: 'cat', rate: '150' });
    expect(sayInput({ key: 'sentence.x', kind: 'text', text: 'a cat' }).rate).toBe('160');
  });
});

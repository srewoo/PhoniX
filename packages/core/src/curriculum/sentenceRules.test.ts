import { describe, expect, it } from 'vitest';
import { checkSentenceGaps, contextPairs } from './sentenceRules';

const texts = ['The rabbit sat in the garden.', 'The robot sat on the carpet.', 'We can see the insect.'];
const pairs = contextPairs(texts);
const taught = new Set(['the', 'rabbit', 'sat', 'in', 'garden', 'robot', 'on', 'carpet', 'we', 'can', 'see', 'insect', 'about', 'slowly', 'jumping']);

describe('checkSentenceGaps', () => {
  it('rejects the "robot" case: a distractor that fits the same slot elsewhere', () => {
    const errors = checkSentenceGaps('w7-u10', [{ text: texts[0]!, gap: 1, distractors: ['robot', 'about'] }], pairs, taught);
    expect(errors).toEqual(['w7-u10: sentence 0 distractor "robot" could fit the gap ("the robot" or "robot sat" appears elsewhere)']);
  });
  it('accepts distractors that cannot fit the gap', () => {
    expect(checkSentenceGaps('w7-u10', [{ text: texts[0]!, gap: 1, distractors: ['slowly', 'jumping'] }], pairs, taught)).toEqual([]);
  });
  it('requires two authored distractors that are taught words and not the answer', () => {
    const errors = checkSentenceGaps('w7-u10', [
      { text: texts[0]!, gap: 1 },
      { text: texts[0]!, gap: 1, distractors: ['rabbit', 'zebra'] },
    ], pairs, taught);
    expect(errors).toEqual([
      'w7-u10: sentence 0 needs two distractors',
      'w7-u10: sentence 1 distractor "rabbit" is the answer',
      'w7-u10: sentence 1 distractor "zebra" is not a taught word',
    ]);
  });
  it('ignores sentences without a gap', () => {
    expect(checkSentenceGaps('w7-u10', [{ text: texts[0]! }], pairs, taught)).toEqual([]);
  });
});

describe('checkSentenceGaps fairness rules', () => {
  const t = new Set([...taught, 'i', 'a', 'bee', 'be', 'tree', 'gladly', 'kindly', 'sadly', 'frozen', 'silent']);
  const p = contextPairs([]);
  it('rejects a homophone of the answer (be/bee)', () => {
    expect(checkSentenceGaps('w5-u14', [{ text: 'I see a bee in the tree.', gap: 3, distractors: ['be', 'slowly'] }], p, t))
      .toContain('w5-u14: sentence 0 distractor "be" sounds the same as the answer "bee"');
  });
  it('rejects two distractors that share an ending the answer lacks (-ly)', () => {
    expect(checkSentenceGaps('w8-u01', [{ text: 'We can see the insect.', gap: 4, distractors: ['gladly', 'kindly'] }], p, t))
      .toEqual(['w8-u01: sentence 0 distractors both end in "-ly" and the answer does not (pick by shape, no reading)']);
  });
  it('rejects the same pair twice in a unit and a word used in more than two rounds', () => {
    const s = (d: string[]) => ({ text: 'We can see the insect.', gap: 4, distractors: d });
    const errors = checkSentenceGaps('w7-u10', [s(['frozen', 'silent']), s(['silent', 'frozen']), s(['frozen', 'sadly'])], p, t);
    expect(errors).toContain('w7-u10: distractor pair "frozen+silent" is used twice');
    expect(errors).toContain('w7-u10: distractor "frozen" is used in 3 rounds (at most 2)');
  });
});

describe('checkSentenceGaps word classes (grammatically impossible distractors)', () => {
  const pos = { rabbit: 'noun', number: 'noun', jumped: 'verb', slowly: 'adverb' } as const;
  const t = new Set([...taught, 'number', 'jumped']);
  const gap = (distractors: string[]) => [{ text: texts[0]!, gap: 1, distractors }];
  it('rejects a distractor of the same class as the answer ("The number sat in the garden")', () => {
    expect(checkSentenceGaps('w7-u10', gap(['number', 'slowly']), pairs, t, pos))
      .toEqual(['w7-u10: sentence 0 distractor "number" is a noun like the answer "rabbit" (it could fit the slot)']);
  });
  it('accepts distractors of other classes', () => {
    expect(checkSentenceGaps('w7-u10', gap(['jumped', 'slowly']), pairs, t, pos)).toEqual([]);
  });
  it('reports words with no class so the lookup stays complete', () => {
    expect(checkSentenceGaps('w7-u10', gap(['about', 'slowly']), pairs, t, pos))
      .toEqual(['w7-u10: sentence 0 distractor "about" has no part of speech']);
  });
  it('rejects a distractor when only one neighbour matches elsewhere (strict check)', () => {
    const p = contextPairs(['The garden is big.']);
    expect(checkSentenceGaps('w7-u10', [{ text: 'We can see the insect.', gap: 4, distractors: ['garden', 'slowly'] }], p, new Set([...t, 'insect', 'garden'])))
      .toContain('w7-u10: sentence 0 distractor "garden" could fit the gap ("the garden" appears elsewhere)');
  });
});

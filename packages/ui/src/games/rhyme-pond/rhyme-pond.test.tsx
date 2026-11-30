import { describe, expect, it } from 'vitest';
import { createRng, rimeOf } from '@phonix/core';
import { findUnit, GRAPHEMES } from '@phonix/content';
import { buildRhymeRounds } from './index';

describe('Rhyme Pond', () => {
  it('pairs each prompt with a rhyming answer and non-rhyming distractors', () => {
    const unit = findUnit('w1-u05')!.unit;
    const byText = new Map(unit.words.map((w) => [w.text, w]));
    const rounds = buildRhymeRounds(unit, { unitId: unit.id, catalog: GRAPHEMES, rng: createRng(4), taughtGraphemes: [], knownWords: [], level: 'basic' });
    expect(rounds.length).toBeGreaterThan(0);
    for (const r of rounds) {
      const rime = rimeOf(byText.get(r.prompt)!, GRAPHEMES);
      expect(rimeOf(byText.get(r.answer)!, GRAPHEMES)).toBe(rime);
      r.options.filter((o) => o !== r.answer).forEach((o) => expect(rimeOf(byText.get(o)!, GRAPHEMES)).not.toBe(rime));
    }
  });
});
